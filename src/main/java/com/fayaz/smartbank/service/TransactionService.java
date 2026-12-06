package com.fayaz.smartbank.service;

import com.fayaz.smartbank.dto.TransferRequest;
import com.fayaz.smartbank.dto.TransferResponse;
import com.fayaz.smartbank.entity.*;
import com.fayaz.smartbank.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class TransactionService {
    private static final int HIGH_RISK_THRESHOLD = 70;

    private final AccountRepository accountRepository;
    private final BeneficiaryRepository beneficiaryRepository;
    private final CustomerRepository customerRepository;
    private final DeviceRepository deviceRepository;
    private final TransactionRepository transactionRepository;
    private final LedgerEntryRepository ledgerEntryRepository;
    private final RiskAssessmentRepository riskAssessmentRepository;
    private final RiskAssessmentService riskAssessmentService;
    private final PasswordEncoder passwordEncoder;

    @Transactional
    public TransferResponse transfer(TransferRequest request) {
        if (request == null || request.sourceAccountId() == null || request.beneficiaryId() == null) {
            throw new IllegalArgumentException("Source account and beneficiary are required");
        }
        validateAmount(request.amount());

        Account source = getAccountForUpdate(request.sourceAccountId());
        validateActiveAccount(source);
        Customer customer = source.getCustomer();
        if (customer == null || customer.getStatus() != CustomerStatus.ACTIVE) {
            throw new IllegalStateException("Customer account is not active");
        }
        if (source.getBalance().compareTo(request.amount()) < 0) {
            throw new IllegalStateException("Insufficient account balance");
        }

        Beneficiary beneficiary = beneficiaryRepository.findById(request.beneficiaryId())
                .orElseThrow(() -> new IllegalArgumentException("Beneficiary not found"));
        if (!customer.getId().equals(beneficiary.getCustomer().getId())) {
            throw new IllegalArgumentException("Beneficiary does not belong to the authenticated customer");
        }
        if (beneficiary.getStatus() != BeneficiaryStatus.ACTIVE) {
            throw new IllegalStateException("Beneficiary is not active");
        }

        String deviceIdentifier = request.deviceIdentifier().trim();
        if (deviceIdentifier.isBlank() || deviceIdentifier.length() > 255) {
            throw new IllegalArgumentException("Invalid device identifier");
        }
        Device device = deviceRepository.findByCustomerIdAndDeviceIdentifier(customer.getId(), deviceIdentifier).orElse(null);
        boolean newDevice = device == null || !device.isTrusted();
        if (device == null) {
            device = Device.builder()
                    .customer(customer)
                    .deviceIdentifier(deviceIdentifier)
                    .deviceName("Web Browser")
                    .trusted(false)
                    .lastSeenAt(LocalDateTime.now())
                    .build();
            deviceRepository.save(device);
        } else {
            device.setLastSeenAt(LocalDateTime.now());
            deviceRepository.save(device);
        }

        boolean highAmount = request.amount().compareTo(new BigDecimal("50000.00")) >= 0;
        boolean newBeneficiary = beneficiary.getCreatedAt() != null && beneficiary.getCreatedAt().isAfter(LocalDateTime.now().minusDays(1));
        boolean frequent = transactionRepository.countBySourceAccountIdAndCreatedAtAfter(
                source.getId(), LocalDateTime.now().minusMinutes(10)) >= 5;

        // Personal baseline: needs at least 3 completed transfers, then flags >= 5x the average (and >= Rs 5,000)
        boolean unusualAmount = false;
        if (transactionRepository.countBySourceAccountIdAndStatus(source.getId(), TransactionStatus.COMPLETED) >= 3) {
            Double avg = transactionRepository.averageCompletedAmount(source.getId());
            unusualAmount = avg != null
                    && request.amount().compareTo(new BigDecimal("5000.00")) >= 0
                    && request.amount().doubleValue() >= avg * 5;
        }
        int hourIst = java.time.ZonedDateTime.now(java.time.ZoneId.of("Asia/Kolkata")).getHour();
        boolean lateNightLarge = hourIst < 5 && request.amount().compareTo(new BigDecimal("10000.00")) >= 0;

        RiskAssessmentService.RiskResult risk = riskAssessmentService.calculateRisk(
                newDevice, newBeneficiary, highAmount, frequent, true, unusualAmount, lateNightLarge);

        TransactionStatus status = switch (risk.riskLevel()) {
            case HIGH -> TransactionStatus.BLOCKED;
            case MEDIUM -> TransactionStatus.PENDING;
            case LOW -> TransactionStatus.COMPLETED;
        };

        Transaction transaction = Transaction.builder()
                .transactionReference(generateTransactionReference())
                .sourceAccount(source)
                .beneficiary(beneficiary)
                .destinationAccount(findInternalDestinationAccount(beneficiary))
                .transactionType(TransactionType.TRANSFER)
                .amount(request.amount())
                .description(cleanDescription(request.description()))
                .status(status)
                .riskScore(risk.score())
                .riskReason(risk.reasons())
                .build();
        transaction = transactionRepository.save(transaction);
        saveRiskAssessment(transaction, risk);

        if (status == TransactionStatus.COMPLETED) {
            completeFinancialTransfer(transaction);
        }

        String responseStatus = status == TransactionStatus.COMPLETED ? "COMPLETED"
                : status == TransactionStatus.PENDING ? "PENDING_VERIFICATION" : "BLOCKED";
        return new TransferResponse(transaction.getTransactionReference(), responseStatus,
                risk.score(), risk.riskLevel().name(), risk.reasons(), source.getBalance());
    }

    @Transactional
    public Transaction approvePendingTransaction(Long transactionId) {
        Transaction transaction = getTransaction(transactionId);
        if (transaction.getStatus() != TransactionStatus.PENDING && transaction.getStatus() != TransactionStatus.BLOCKED) {
            throw new IllegalStateException("Only pending or blocked transactions can be approved");
        }
        Account source = getAccountForUpdate(transaction.getSourceAccount().getId());
        validateActiveAccount(source);
        if (source.getBalance().compareTo(transaction.getAmount()) < 0) {
            throw new IllegalStateException("Insufficient account balance");
        }
        transaction.setSourceAccount(source);
        transaction.setStatus(TransactionStatus.PROCESSING);
        transactionRepository.save(transaction);
        completeFinancialTransfer(transaction);
        transaction.setRiskReason(appendOfficerAction(transaction.getRiskReason(), "Approved by bank officer"));
        return transactionRepository.save(transaction);
    }

    @Transactional
    public Transaction rejectPendingTransaction(Long transactionId, String reason) {
        Transaction transaction = getTransaction(transactionId);
        if (transaction.getStatus() != TransactionStatus.PENDING && transaction.getStatus() != TransactionStatus.BLOCKED) {
            throw new IllegalStateException("Only pending or blocked transactions can be rejected");
        }
        transaction.setStatus(TransactionStatus.FAILED);
        transaction.setRiskReason(appendOfficerAction(transaction.getRiskReason(),
                "Rejected by bank officer: " + ((reason == null || reason.isBlank()) ? "No reason provided" : reason.trim())));
        return transactionRepository.save(transaction);
    }

    @Transactional
    public TransferResponse confirmTransfer(String reference, String password, User authenticatedUser) {
        if (password == null || password.isBlank()) {
            throw new IllegalArgumentException("Password is required to confirm this pending or high-risk transfer");
        }
        if (authenticatedUser == null) {
            throw new org.springframework.security.access.AccessDeniedException("Authentication required");
        }
        if (!passwordEncoder.matches(password, authenticatedUser.getPassword())) {
            throw new IllegalArgumentException("Incorrect password. The transfer was not completed.");
        }

        Transaction transaction = transactionRepository.findByTransactionReference(reference)
                .orElseThrow(() -> new IllegalArgumentException("Transaction not found"));
        Customer customer = transaction.getSourceAccount().getCustomer();
        if (customer == null || customer.getUser() == null || !customer.getUser().getId().equals(authenticatedUser.getId())) {
            throw new org.springframework.security.access.AccessDeniedException("You are not authorized to confirm this transaction");
        }
        if (transaction.getStatus() != TransactionStatus.PENDING && transaction.getStatus() != TransactionStatus.BLOCKED) {
            throw new IllegalStateException("Only pending or blocked transfers can be confirmed with a password");
        }

        Account source = getAccountForUpdate(transaction.getSourceAccount().getId());
        validateActiveAccount(source);
        if (source.getBalance().compareTo(transaction.getAmount()) < 0) {
            throw new IllegalStateException("Insufficient account balance");
        }
        transaction.setSourceAccount(source);
        transaction.setStatus(TransactionStatus.PROCESSING);
        transactionRepository.save(transaction);
        completeFinancialTransfer(transaction);
        String confirmationAction = transaction.getRiskScore() >= HIGH_RISK_THRESHOLD
                ? "Confirmed by customer password (high-risk)"
                : "Confirmed by customer password (pending review)";
        transaction.setRiskReason(appendOfficerAction(transaction.getRiskReason(), confirmationAction));
        transactionRepository.save(transaction);
        String level = transaction.getRiskScore() >= HIGH_RISK_THRESHOLD ? "HIGH"
                : transaction.getRiskScore() >= 40 ? "MEDIUM" : "LOW";
        return new TransferResponse(transaction.getTransactionReference(), "COMPLETED", transaction.getRiskScore(),
                level, transaction.getRiskReason(), source.getBalance());
    }

    @Transactional
    public Transaction processTransaction(Long transactionId) {
        Transaction transaction = getTransaction(transactionId);
        if (transaction.getStatus() != TransactionStatus.PENDING && transaction.getStatus() != TransactionStatus.BLOCKED) {
            throw new IllegalStateException("Transaction is not awaiting processing");
        }
        transaction.setStatus(TransactionStatus.PROCESSING);
        return transactionRepository.save(transaction);
    }

    @Transactional(readOnly = true)
    public Transaction getTransaction(Long transactionId) {
        return transactionRepository.findById(transactionId)
                .orElseThrow(() -> new IllegalArgumentException("Transaction not found"));
    }

    @Transactional(readOnly = true)
    public Transaction getByReference(String reference) {
        return transactionRepository.findByTransactionReference(reference)
                .orElseThrow(() -> new IllegalArgumentException("Transaction not found"));
    }

    @Transactional(readOnly = true)
    public List<Transaction> getAccountTransactions(Long accountId) {
        return transactionRepository.findByAccountIdIncludingIncoming(accountId);
    }

    @Transactional(readOnly = true)
    public List<Transaction> getPendingTransactions() {
        return transactionRepository.findByStatusOrderByCreatedAtDesc(TransactionStatus.PENDING);
    }

    @Transactional(readOnly = true)
    public List<Transaction> getBlockedTransactions() {
        return transactionRepository.findByStatusOrderByCreatedAtDesc(TransactionStatus.BLOCKED);
    }

    @Transactional(readOnly = true)
    public List<Transaction> getHighRiskTransactions() {
        return transactionRepository.findByRiskScoreGreaterThanEqual(HIGH_RISK_THRESHOLD);
    }

    @Transactional(readOnly = true)
    public List<Transaction> getByStatus(TransactionStatus status) {
        return transactionRepository.findByStatusOrderByCreatedAtDesc(status);
    }

    @Transactional
    public Transaction deposit(Long accountId, BigDecimal amount, String description) {
        validateAmount(amount);
        Account account = getAccountForUpdate(accountId);
        validateActiveAccount(account);
        BigDecimal newBalance = account.getBalance().add(amount);
        account.setBalance(newBalance);
        accountRepository.save(account);

        Transaction transaction = Transaction.builder()
                .transactionReference(generateTransactionReference())
                .sourceAccount(account)
                .transactionType(TransactionType.DEPOSIT)
                .amount(amount)
                .description(cleanDescription(description))
                .status(TransactionStatus.COMPLETED)
                .riskScore(0)
                .riskReason("Officer deposit")
                .build();
        transaction = transactionRepository.save(transaction);
        ledgerEntryRepository.save(LedgerEntry.builder()
                .transaction(transaction)
                .account(account)
                .entryType(LedgerEntryType.CREDIT)
                .amount(amount)
                .balanceAfter(newBalance)
                .description(transaction.getDescription())
                .build());
        return transaction;
    }

    private void completeFinancialTransfer(Transaction transaction) {
        Account source = getAccountForUpdate(transaction.getSourceAccount().getId());
        validateActiveAccount(source);
        BigDecimal amount = transaction.getAmount();
        if (source.getBalance().compareTo(amount) < 0) {
            throw new IllegalStateException("Insufficient account balance");
        }

        Account destination = transaction.getDestinationAccount();
        if (destination == null && transaction.getBeneficiary() != null) {
            destination = accountRepository.findByAccountNumber(transaction.getBeneficiary().getAccountNumber()).orElse(null);
        }
        if (destination != null && destination.getId().equals(source.getId())) {
            destination = null;
        }
        if (destination != null && destination.getStatus() != AccountStatus.ACTIVE) {
            throw new IllegalStateException("Beneficiary account is not active");
        }
        if (destination != null) {
            destination = accountRepository.findByIdForUpdate(destination.getId()).orElseThrow(() -> new IllegalStateException("Destination account not found"));
            if (destination.getStatus() != AccountStatus.ACTIVE) {
                throw new IllegalStateException("Beneficiary account is not active");
            }
        }

        BigDecimal sourceBalance = source.getBalance().subtract(amount);
        source.setBalance(sourceBalance);
        accountRepository.save(source);

        if (destination != null) {
            BigDecimal destinationBalance = destination.getBalance().add(amount);
            destination.setBalance(destinationBalance);
            accountRepository.save(destination);
            transaction.setDestinationAccount(destination);
            ledgerEntryRepository.save(LedgerEntry.builder()
                    .transaction(transaction)
                    .account(destination)
                    .entryType(LedgerEntryType.CREDIT)
                    .amount(amount)
                    .balanceAfter(destinationBalance)
                    .description("Transfer received: " + transaction.getTransactionReference())
                    .build());
        }

        transaction.setSourceAccount(source);
        transaction.setStatus(TransactionStatus.COMPLETED);
        transactionRepository.save(transaction);
        ledgerEntryRepository.save(LedgerEntry.builder()
                .transaction(transaction)
                .account(source)
                .entryType(LedgerEntryType.DEBIT)
                .amount(amount)
                .balanceAfter(sourceBalance)
                .description(transaction.getDescription())
                .build());
    }

    private Account findInternalDestinationAccount(Beneficiary beneficiary) {
        if (beneficiary == null || beneficiary.getAccountNumber() == null) {
            return null;
        }
        String accountNumber = beneficiary.getAccountNumber().trim();
        Account destination = accountRepository.findByAccountNumber(accountNumber).orElse(null);
        if (destination == null) {
            // Be tolerant of accidental spaces/case in manually entered beneficiary details.
            String normalized = accountNumber.replaceAll("\\s+", "").toUpperCase();
            if (!normalized.equals(accountNumber)) {
                destination = accountRepository.findByAccountNumber(normalized).orElse(null);
            }
        }
        if (destination != null && beneficiary.getCustomer() != null
                && destination.getCustomer() != null
                && destination.getCustomer().getId().equals(beneficiary.getCustomer().getId())) {
            throw new IllegalArgumentException("You cannot transfer money to your own account");
        }
        return destination;
    }

    private void saveRiskAssessment(Transaction transaction, RiskAssessmentService.RiskResult risk) {
        riskAssessmentRepository.save(RiskAssessment.builder()
                .transaction(transaction)
                .riskScore(risk.score())
                .riskLevel(risk.riskLevel())
                .reasons(risk.reasons())
                .requiresVerification(risk.requiresVerification())
                .build());
    }

    private Account getAccountForUpdate(Long accountId) {
        return accountRepository.findByIdForUpdate(accountId)
                .orElseThrow(() -> new IllegalArgumentException("Source account not found"));
    }

    private void validateActiveAccount(Account account) {
        if (account.getStatus() != AccountStatus.ACTIVE) {
            throw new IllegalStateException("Source account is not active");
        }
    }

    private void validateAmount(BigDecimal amount) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0 || amount.scale() > 2) {
            throw new IllegalArgumentException("Amount must be greater than zero and use at most two decimal places");
        }
    }

    private String cleanDescription(String description) {
        if (description == null) return null;
        String value = description.trim();
        return value.isBlank() ? null : value.substring(0, Math.min(value.length(), 255));
    }

    private String appendOfficerAction(String existing, String action) {
        String result = (existing == null || existing.isBlank()) ? action : existing + " | " + action;
        return result.length() > 500 ? result.substring(0, 500) : result;
    }

    private String generateTransactionReference() {
        String reference;
        do {
            reference = "SB" + System.currentTimeMillis() + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        } while (transactionRepository.existsByTransactionReference(reference));
        return reference;
    }
}
