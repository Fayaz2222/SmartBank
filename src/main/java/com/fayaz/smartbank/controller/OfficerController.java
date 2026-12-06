package com.fayaz.smartbank.controller;

import com.fayaz.smartbank.entity.Account;
import com.fayaz.smartbank.entity.Customer;
import com.fayaz.smartbank.entity.CustomerStatus;
import com.fayaz.smartbank.entity.KycStatus;
import com.fayaz.smartbank.entity.Transaction;
import com.fayaz.smartbank.entity.TransactionStatus;
import com.fayaz.smartbank.entity.User;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import com.fayaz.smartbank.repository.AccountRepository;
import com.fayaz.smartbank.repository.CustomerRepository;
import com.fayaz.smartbank.repository.TransactionRepository;
import com.fayaz.smartbank.service.CustomerService;
import com.fayaz.smartbank.service.OfficerService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/officer")
@RequiredArgsConstructor
public class OfficerController {

    private final CustomerRepository customerRepository;
    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final CustomerService customerService;
    private final OfficerService officerService;

    // =========================================================
    // CREATE ANOTHER BANK OFFICER
    // =========================================================

    @PostMapping("/officers")
    public ResponseEntity<OfficerCreatedResponse> createOfficer(
            @Valid @RequestBody CreateOfficerRequest request) {
        User officer = officerService.createOfficer(
                request.username(),
                request.email(),
                request.password());
        return ResponseEntity.ok(new OfficerCreatedResponse(
                officer.getId(), officer.getUsername(), officer.getEmail(), officer.getRole().name(), officer.getStatus().name()));
    }

    // =========================================================
    // DASHBOARD
    // =========================================================

    @GetMapping("/dashboard")
    public ResponseEntity<DashboardResponse> dashboard() {

        return ResponseEntity.ok(
                new DashboardResponse(
                        customerRepository.count(),

                        customerRepository.countByStatus(
                                CustomerStatus.ACTIVE
                        ),

                        customerRepository.countByStatus(
                                CustomerStatus.BLOCKED
                        ),

                        customerRepository.countByKycStatus(
                                KycStatus.PENDING
                        ),

                        accountRepository.count(),

                        transactionRepository.count(),

                        transactionRepository.countByStatus(
                                TransactionStatus.PENDING
                        ),

                        transactionRepository.countByStatus(
                                TransactionStatus.BLOCKED
                        ),

                        transactionRepository.countByStatus(
                                TransactionStatus.COMPLETED
                        ),

                        transactionRepository
                                .countByRiskScoreGreaterThanEqual(70)
                )
        );
    }

    // =========================================================
    // CUSTOMERS
    // =========================================================

    @GetMapping("/customers")
    public ResponseEntity<List<CustomerSummary>>
    customers() {

        return ResponseEntity.ok(
                customerRepository
                        .findAllByOrderByCreatedAtDesc()
                        .stream()
                        .map(this::customerSummary)
                        .toList()
        );
    }

    // =========================================================
    // CUSTOMER ACCOUNTS
    // =========================================================

    @GetMapping("/customers/{customerId}/accounts")
    public ResponseEntity<List<AccountSummary>>
    customerAccounts(
            @PathVariable Long customerId
    ) {

        return ResponseEntity.ok(
                accountRepository
                        .findByCustomerId(customerId)
                        .stream()
                        .map(this::accountSummary)
                        .toList()
        );
    }

    // =========================================================
    // ALL TRANSACTIONS
    // =========================================================

    @GetMapping("/transactions")
    public ResponseEntity<List<TransactionSummary>>
    transactions() {

        return ResponseEntity.ok(
                transactionRepository
                        .findAllByOrderByCreatedAtDesc()
                        .stream()
                        .map(this::transactionSummary)
                        .toList()
        );
    }

    // =========================================================
    // PENDING TRANSACTIONS
    // =========================================================

    @GetMapping("/transactions/pending")
    public ResponseEntity<List<TransactionSummary>>
    pendingTransactions() {

        return ResponseEntity.ok(
                transactionRepository
                        .findByStatusOrderByCreatedAtDesc(
                                TransactionStatus.PENDING
                        )
                        .stream()
                        .map(this::transactionSummary)
                        .toList()
        );
    }

    // =========================================================
    // BLOCKED TRANSACTIONS
    // =========================================================

    @GetMapping("/transactions/blocked")
    public ResponseEntity<List<TransactionSummary>>
    blockedTransactions() {

        return ResponseEntity.ok(
                transactionRepository
                        .findByStatusOrderByCreatedAtDesc(
                                TransactionStatus.BLOCKED
                        )
                        .stream()
                        .map(this::transactionSummary)
                        .toList()
        );
    }

    // =========================================================
    // HIGH RISK TRANSACTIONS
    // =========================================================

    @GetMapping("/transactions/risk")
    public ResponseEntity<List<TransactionSummary>>
    riskTransactions() {

        return ResponseEntity.ok(
                transactionRepository
                        .findByRiskScoreGreaterThanEqual(70)
                        .stream()
                        .map(this::transactionSummary)
                        .toList()
        );
    }

    // =========================================================
    // APPROVE
    // =========================================================

    @PutMapping("/transactions/{transactionId}/approve")
    public ResponseEntity<TransactionSummary>
    approve(
            @PathVariable Long transactionId, @RequestBody(required=false) java.util.Map<String,String> override
    ) {

        return ResponseEntity.ok(
                transactionSummary(
                        officerService.approveTransaction(
                                transactionId, override==null?null:override.get("reason")
                        )
                )
        );
    }

    // =========================================================
    // REJECT
    // =========================================================

    @PutMapping("/transactions/{transactionId}/reject")
    public ResponseEntity<TransactionSummary>
    reject(
            @PathVariable Long transactionId
    ) {

        return ResponseEntity.ok(
                transactionSummary(
                        officerService.rejectTransaction(
                                transactionId
                        )
                )
        );
    }

    // =========================================================
    // KYC VERIFY
    // =========================================================

    @PutMapping("/customers/{customerId}/kyc/verify")
    public ResponseEntity<CustomerSummary>
    verifyKyc(
            @PathVariable Long customerId
    ) {

        return ResponseEntity.ok(
                customerSummary(
                        customerService.updateKyc(
                                customerId,
                                KycStatus.VERIFIED
                        )
                )
        );
    }

    // =========================================================
    // KYC REJECT
    // =========================================================

    @PutMapping("/customers/{customerId}/kyc/reject")
    public ResponseEntity<CustomerSummary>
    rejectKyc(
            @PathVariable Long customerId
    ) {

        return ResponseEntity.ok(
                customerSummary(
                        customerService.updateKyc(
                                customerId,
                                KycStatus.REJECTED
                        )
                )
        );
    }

    // =========================================================
    // BLOCK CUSTOMER
    // =========================================================

    @PutMapping("/customers/{customerId}/block")
    public ResponseEntity<CustomerSummary>
    blockCustomer(
            @PathVariable Long customerId
    ) {

        return ResponseEntity.ok(
                customerSummary(
                        customerService.blockCustomer(
                                customerId
                        )
                )
        );
    }

    // =========================================================
    // ACTIVATE CUSTOMER
    // =========================================================

    @PutMapping("/customers/{customerId}/activate")
    public ResponseEntity<CustomerSummary>
    activateCustomer(
            @PathVariable Long customerId
    ) {

        return ResponseEntity.ok(
                customerSummary(
                        customerService.activateCustomer(
                                customerId
                        )
                )
        );
    }

    // =========================================================
    // CLOSE CUSTOMER
    // =========================================================

    @PutMapping("/customers/{customerId}/close")
    public ResponseEntity<CustomerSummary>
    closeCustomer(
            @PathVariable Long customerId
    ) {

        return ResponseEntity.ok(
                customerSummary(
                        customerService.closeCustomer(
                                customerId
                        )
                )
        );
    }

    // =========================================================
    // FREEZE ACCOUNT
    // =========================================================

    @PutMapping("/accounts/{accountId}/freeze")
    public ResponseEntity<AccountSummary>
    freezeAccount(
            @PathVariable Long accountId
    ) {

        Account account =
                accountRepository.findById(accountId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Account not found"
                                )
                        );

        account.setStatus(
                com.fayaz.smartbank.entity.AccountStatus.FROZEN
        );

        return ResponseEntity.ok(
                accountSummary(
                        accountRepository.save(account)
                )
        );
    }

    // =========================================================
    // ACTIVATE ACCOUNT
    // =========================================================

    @PutMapping("/accounts/{accountId}/activate")
    public ResponseEntity<AccountSummary>
    activateAccount(
            @PathVariable Long accountId
    ) {

        Account account =
                accountRepository.findById(accountId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Account not found"
                                )
                        );

        account.setStatus(
                com.fayaz.smartbank.entity.AccountStatus.ACTIVE
        );

        return ResponseEntity.ok(
                accountSummary(
                        accountRepository.save(account)
                )
        );
    }

    // =========================================================
    // CUSTOMER RESPONSE
    // =========================================================

    private CustomerSummary customerSummary(
            Customer customer
    ) {

        return new CustomerSummary(
                customer.getId(),
                customer.getCustomerNumber(),
                customer.getFullName(),
                customer.getPhone(),
                customer.getDateOfBirth(),

                customer.getKycStatus() == null
                        ? null
                        : customer.getKycStatus().name(),

                customer.getStatus() == null
                        ? null
                        : customer.getStatus().name(),

                customer.getUser() == null
                        ? null
                        : customer.getUser().getEmail(),

                customer.getCreatedAt()
        );
    }

    // =========================================================
    // ACCOUNT RESPONSE
    // =========================================================

    private AccountSummary accountSummary(
            Account account
    ) {

        return new AccountSummary(
                account.getId(),
                account.getCustomer().getId(),
                account.getAccountNumber(),

                account.getAccountType() == null
                        ? null
                        : account.getAccountType().name(),

                account.getBalance(),
                account.getCurrency(),

                account.getStatus() == null
                        ? null
                        : account.getStatus().name()
        );
    }

    // =========================================================
    // TRANSACTION RESPONSE
    // =========================================================

    private TransactionSummary transactionSummary(
            Transaction transaction
    ) {

        return new TransactionSummary(
                transaction.getId(),
                transaction.getTransactionReference(),

                transaction.getSourceAccount() == null
                        ? null
                        : transaction.getSourceAccount().getId(),

                transaction.getSourceAccount() == null
                        ? null
                        : transaction.getSourceAccount()
                                .getCustomer()
                                .getId(),

                transaction.getSourceAccount() == null
                        ? null
                        : transaction.getSourceAccount()
                                .getAccountNumber(),

                transaction.getBeneficiary() == null
                        ? null
                        : transaction.getBeneficiary()
                                .getBeneficiaryName(),

                transaction.getAmount(),
                transaction.getDescription(),

                transaction.getStatus() == null
                        ? null
                        : transaction.getStatus().name(),

                transaction.getRiskScore(),
                transaction.getRiskReason(),
                transaction.getCreatedAt(), transaction.getHoldUntil()
        );
    }

    // =========================================================
    // DTOs
    // =========================================================

    public record DashboardResponse(
            long totalCustomers,
            long activeCustomers,
            long blockedCustomers,
            long pendingKyc,
            long totalAccounts,
            long totalTransactions,
            long pendingTransactions,
            long blockedTransactions,
            long completedTransactions,
            long highRiskTransactions
    ) {}

    public record CustomerSummary(
            Long id,
            String customerNumber,
            String fullName,
            String phone,
            LocalDate dateOfBirth,
            String kycStatus,
            String status,
            String email,
            LocalDateTime createdAt
    ) {}

    public record AccountSummary(
            Long id,
            Long customerId,
            String accountNumber,
            String accountType,
            BigDecimal balance,
            String currency,
            String status
    ) {}

    public record TransactionSummary(
            Long id,
            String reference,
            Long accountId,
            Long customerId,
            String accountNumber,
            String beneficiary,
            BigDecimal amount,
            String description,
            String status,
            Integer riskScore,
            String riskReason,
            LocalDateTime createdAt, LocalDateTime holdUntil
    ) {}
    public record CreateOfficerRequest(
            @NotBlank @Size(min = 4, max = 50) String username,
            @NotBlank @Email @Size(max = 100) String email,
            @NotBlank @Size(min = 6, max = 100) String password
    ) {}

    public record OfficerCreatedResponse(
            Long id, String username, String email, String role, String status
    ) {}

}