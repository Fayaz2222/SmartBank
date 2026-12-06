package com.fayaz.smartbank.service;

import com.fayaz.smartbank.dto.TransferRequest;
import com.fayaz.smartbank.dto.TransferResponse;
import com.fayaz.smartbank.entity.*;
import com.fayaz.smartbank.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import java.security.SecureRandom;
import java.time.*;
import java.util.ArrayList;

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
    private final MailService mailService;
    private final TransferEvents events;
    @jakarta.persistence.PersistenceContext
    private jakarta.persistence.EntityManager entityManager;
    private static final SecureRandom RANDOM = new SecureRandom();
    @Value("${smartbank.transfer.daily-limit:100000}")
    private BigDecimal dailyLimit;
    @Value("${smartbank.transfer.cooling-threshold:10000}")
    private BigDecimal coolingThreshold;
    @Value("${smartbank.transfer.cooling-hours:2}")
    private long coolingHours;


    @Transactional(isolation = Isolation.READ_COMMITTED)
    public TransferResponse transfer(TransferRequest request, User authenticatedUser) {
        if (request == null || request.sourceAccountId() == null || request.beneficiaryId() == null) {
            throw new IllegalArgumentException("Source account and beneficiary are required");
        }
        validateAmount(request.amount());

        Account source = getAccountForUpdate(request.sourceAccountId());
        validateActiveAccount(source);
        Customer customer = source.getCustomer();
        if (authenticatedUser == null || authenticatedUser.getRole() != Role.CUSTOMER || authenticatedUser.getStatus() != UserStatus.ACTIVE
                || customer == null || customer.getUser() == null || !customer.getUser().getId().equals(authenticatedUser.getId()))
            throw new AccessDeniedException("Not your account");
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

        enforceDailyLimit(source, request.amount());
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

        boolean scam = RiskAssessmentService.hasScamPattern(cleanDescription(request.description()));
        boolean cooling = newBeneficiary && request.amount().compareTo(coolingThreshold) >= 0
                && !transactionRepository.existsByBeneficiaryIdAndStatusAndAmountGreaterThanEqual(beneficiary.getId(), TransactionStatus.COMPLETED, coolingThreshold);
        RiskAssessmentService.RiskResult rawRisk = riskAssessmentService.calculateRisk(
                newDevice, newBeneficiary, highAmount, frequent, true, unusualAmount, lateNightLarge, scam);
        RiskAssessmentService.RiskResult risk = new RiskAssessmentService.RiskResult(rawRisk.score(), rawRisk.riskLevel(),
                rawRisk.reasons() + (cooling ? " New beneficiary cooling-off period applies." : ""),
                rawRisk.riskLevel() != RiskLevel.HIGH && (rawRisk.requiresVerification() || cooling));
        TransactionStatus status = risk.riskLevel() == RiskLevel.HIGH ? TransactionStatus.BLOCKED
                : risk.requiresVerification() ? TransactionStatus.PENDING : TransactionStatus.COMPLETED;
        List<String> codes = new ArrayList<>();
        if (newDevice) codes.add("NEW_DEVICE");
        if (newBeneficiary) codes.add("NEW_BENEFICIARY");
        if (highAmount) codes.add("HIGH_AMOUNT");
        if (frequent) codes.add("FREQUENT_TRANSFERS");
        if (unusualAmount) codes.add("UNUSUAL_AMOUNT");
        if (lateNightLarge) codes.add("LATE_NIGHT");
        if (scam) codes.add("SCAM_LANGUAGE");
        if (cooling) codes.add("COOLING_OFF");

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
                .riskCodes(String.join(",", codes))
                .releaseAfter(cooling ? LocalDateTime.now().plusHours(coolingHours) : null)
                .build();
        transaction = transactionRepository.save(transaction);
        saveRiskAssessment(transaction, risk);

        events.audit(transaction, "TRANSFER_REQUESTED", null, false);
        events.audit(transaction, status == TransactionStatus.COMPLETED ? "RISK_CLEARED" : "TRANSFER_HELD", risk.reasons(), true);
        if (status == TransactionStatus.COMPLETED) {
            completeFinancialTransfer(transaction);
        } else {
            events.notifyCustomer(source, transaction, "Transfer held",
                    "INR " + transaction.getAmount() + " was not debited. " + risk.reasons()
                    + (status == TransactionStatus.BLOCKED ? " Officer review required." : " Email verification required.")
                    + (cooling ? " Cooling-off ends at " + transaction.getReleaseAfter() + " (server time)." : ""));
        }
        return response(transaction, source);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public Transaction approvePendingTransaction(Long transactionId) {
        Transaction transaction = locked(transactionId);
        assertAwaiting(transaction);
        assertCoolingFinished(transaction);
        Account source = getAccountForUpdate(transaction.getSourceAccount().getId());
        transaction.setSourceAccount(source);
        completeFinancialTransfer(transaction);
        events.audit(transaction, "OFFICER_APPROVED", null, false);
        return transaction;
    }

    @Transactional
    public Transaction rejectPendingTransaction(Long transactionId, String reason) {
        Transaction transaction = locked(transactionId);
        assertAwaiting(transaction);
        transaction.setStatus(TransactionStatus.FAILED);
        clearOtp(transaction);
        events.audit(transaction, "OFFICER_REJECTED", reason, false);
        events.notifyCustomer(transaction.getSourceAccount(), transaction, "Transfer rejected", "Your held transfer was rejected. No debit was made.");
        return transactionRepository.save(transaction);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void requestTransferOtp(String reference, User user) {
        Transaction tx = ownedPending(reference, user);
        assertCoolingFinished(tx);
        LocalDateTime now = LocalDateTime.now();
        if (tx.getOtpAttempts() != null && tx.getOtpAttempts() >= 5)
            throw new IllegalStateException("Verification attempts exhausted. Contact an officer.");
        if (tx.getOtpSendCount() != null && tx.getOtpSendCount() >= 5)
            throw new IllegalStateException("OTP send limit reached. Contact an officer.");
        if (tx.getOtpSentAt() != null && tx.getOtpSentAt().plusSeconds(60).isAfter(now))
            throw new IllegalStateException("Wait 60 seconds before requesting another code.");
        String otp = String.format(java.util.Locale.ROOT, "%06d", RANDOM.nextInt(1_000_000));
        // The registered address is read from the database, never accepted from the request.
        try { mailService.send(tx.getSourceAccount().getCustomer().getUser().getEmail(),
                "SmartBank transfer verification", "Code: " + otp + "\nReference: " + tx.getTransactionReference()
                + "\nAmount: INR " + tx.getAmount() + "\nExpires in 5 minutes. Never share this code. If you did not request this transfer, report fraud."); } catch (RuntimeException e) {
            throw new IllegalStateException("Unable to deliver verification email. Please try again or contact support.");
        }
        tx.setOtpHash(passwordEncoder.encode(otp));
        tx.setOtpExpiresAt(LocalDateTime.now().plusMinutes(5));
        tx.setOtpSentAt(now);
        tx.setOtpSendCount(tx.getOtpSendCount() == null ? 1 : tx.getOtpSendCount() + 1);
        transactionRepository.save(tx);
        events.audit(tx, "OTP_SENT", null, true);
    }

    // Commit failed attempt counters; all financial errors still roll back.
    @Transactional(isolation = Isolation.READ_COMMITTED, noRollbackFor = InvalidOtpException.class)
    public TransferResponse confirmTransfer(String reference, String otp, User authenticatedUser) {
        Transaction tx = ownedPending(reference, authenticatedUser);
        assertCoolingFinished(tx);
        if (tx.getOtpAttempts() != null && tx.getOtpAttempts() >= 5)
            throw new IllegalStateException("Verification attempts exhausted. Contact an officer.");
        if (tx.getOtpHash() == null || tx.getOtpExpiresAt() == null || !tx.getOtpExpiresAt().isAfter(LocalDateTime.now()))
            throw new IllegalStateException("Request a new email verification code.");
        if (otp == null || !otp.matches("[0-9]{6}") || !passwordEncoder.matches(otp, tx.getOtpHash())) {
            tx.setOtpAttempts(tx.getOtpAttempts() == null ? 1 : tx.getOtpAttempts() + 1);
            if (tx.getOtpAttempts() >= 5) clearOtp(tx);
            transactionRepository.save(tx);
            events.audit(tx, "OTP_FAILED", null, false);
            throw new InvalidOtpException("Incorrect verification code. The transfer was not completed.");
        }
        Account source = getAccountForUpdate(tx.getSourceAccount().getId());
        tx.setSourceAccount(source);
        completeFinancialTransfer(tx);
        events.audit(tx, "CUSTOMER_OTP_VERIFIED", null, false);
        return response(tx, source);
    }

    public static class InvalidOtpException extends IllegalArgumentException {
        public InvalidOtpException(String message) { super(message); }
    }

    private Transaction ownedPending(String reference, User user) {
        if (user == null || user.getRole() != Role.CUSTOMER || user.getStatus() != UserStatus.ACTIVE)
            throw new AccessDeniedException("Customer access required");
        Transaction tx = transactionRepository.findReferenceForUpdate(reference)
                .orElseThrow(() -> new IllegalArgumentException("Transaction not found"));
        var owner = tx.getSourceAccount().getCustomer().getUser();
        if (!owner.getId().equals(user.getId())) throw new AccessDeniedException("Not your transfer");
        if (tx.getStatus() != TransactionStatus.PENDING || tx.getRiskScore() >= HIGH_RISK_THRESHOLD)
            throw new IllegalStateException("Only pending non-high-risk transfers can be verified. Blocked transfers require an officer.");
        return tx;
    }

    private Transaction locked(Long id) {
        return transactionRepository.findForUpdate(id).orElseThrow(() -> new IllegalArgumentException("Transaction not found"));
    }
    private void assertAwaiting(Transaction tx) {
        if (tx.getStatus() != TransactionStatus.PENDING && tx.getStatus() != TransactionStatus.BLOCKED)
            throw new IllegalStateException("Transfer is not awaiting review");
    }
    private void assertCoolingFinished(Transaction tx) {
        if (tx.getReleaseAfter() != null && tx.getReleaseAfter().isAfter(LocalDateTime.now()))
            throw new IllegalStateException("Cooling-off period is still active until " + tx.getReleaseAfter() + " (server time).");
    }
    private void clearOtp(Transaction tx) {
        tx.setOtpHash(null);
        tx.setOtpExpiresAt(null);
    }
    private TransferResponse response(Transaction tx, Account source) {
        String level = tx.getRiskScore() >= HIGH_RISK_THRESHOLD ? "HIGH" : tx.getRiskScore() >= 40 ? "MEDIUM" : "LOW";
        return new TransferResponse(tx.getTransactionReference(), tx.getStatus() == TransactionStatus.PENDING
                ? "PENDING_VERIFICATION" : tx.getStatus().name(), tx.getRiskScore(), level, tx.getRiskReason(),
                tx.getReleaseAfter(), source.getBalance());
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
        events.audit(transaction, "OFFICER_DEPOSIT", null, false);
        events.notifyCustomer(account, transaction, "Credit received", "INR " + amount + " was credited to your account.");
        return transaction;
    }

    private void enforceDailyLimit(Account source, BigDecimal amount) {
        // Ledger timestamps use the JVM time zone; convert the Indian banking day to that same zone.
        ZoneId india = ZoneId.of("Asia/Kolkata");
        LocalDate day = LocalDate.now(india);
        LocalDateTime start = day.atStartOfDay(india).withZoneSameInstant(ZoneId.systemDefault()).toLocalDateTime();
        LocalDateTime end = day.plusDays(1).atStartOfDay(india).withZoneSameInstant(ZoneId.systemDefault()).toLocalDateTime();
        BigDecimal spent = ledgerEntryRepository.dailyTransferTotal(source.getId(), start, end);
        if ((spent == null ? BigDecimal.ZERO : spent).add(amount).compareTo(dailyLimit) > 0)
            throw new IllegalStateException("Daily transfer limit of INR " + dailyLimit + " exceeded.");
    }

    private void completeFinancialTransfer(Transaction transaction) {
        Account source = getAccountForUpdate(transaction.getSourceAccount().getId());
        validateActiveAccount(source);
        if (source.getCustomer() == null || source.getCustomer().getStatus() != CustomerStatus.ACTIVE)
            throw new IllegalStateException("Customer account is not active");
        if (transaction.getBeneficiary() == null || transaction.getBeneficiary().getStatus() != BeneficiaryStatus.ACTIVE)
            throw new IllegalStateException("Beneficiary is not active");
        assertCoolingFinished(transaction);
        BigDecimal amount = transaction.getAmount();
        enforceDailyLimit(source, amount);
        if (source.getBalance().compareTo(amount) < 0) {
            throw new IllegalStateException("Insufficient account balance");
        }

        Account destination = transaction.getDestinationAccount();
        if (destination == null && transaction.getBeneficiary() != null) {
            destination = accountRepository.findByAccountNumber(transaction.getBeneficiary().getAccountNumber()).orElse(null);
        }
        if (destination != null && destination.getId().equals(source.getId())) {
            throw new IllegalArgumentException("You cannot transfer money to your own account");
        }
        if (destination != null && destination.getStatus() != AccountStatus.ACTIVE) {
            throw new IllegalStateException("Beneficiary account is not active");
        }
        if (destination != null) {
            destination = getAccountForUpdate(destination.getId());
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
        clearOtp(transaction);
        transactionRepository.save(transaction);
        ledgerEntryRepository.save(LedgerEntry.builder()
                .transaction(transaction)
                .account(source)
                .entryType(LedgerEntryType.DEBIT)
                .amount(amount)
                .balanceAfter(sourceBalance)
                .description(transaction.getDescription())
                .build());
        events.audit(transaction, "TRANSFER_COMPLETED", null, true);
        events.notifyCustomer(source, transaction, "Debit completed", "INR " + amount + " was debited from your account.");
        if (destination != null)
            events.notifyCustomer(destination, transaction, "Credit received", "INR " + amount + " was credited to your account.");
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
        Account account = accountRepository.findByIdForUpdate(accountId)
                .orElseThrow(() -> new IllegalArgumentException("Account not found"));
        // A JPA context may already have loaded the row while checking ownership.
        // Refresh under the write lock so balances cannot be overwritten from a stale snapshot.
        entityManager.refresh(account, jakarta.persistence.LockModeType.PESSIMISTIC_WRITE);
        return account;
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

    private String generateTransactionReference() {
        String reference;
        do {
            reference = "SB" + System.currentTimeMillis() + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        } while (transactionRepository.existsByTransactionReference(reference));
        return reference;
    }
}
