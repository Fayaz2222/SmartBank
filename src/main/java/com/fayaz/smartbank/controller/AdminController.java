package com.fayaz.smartbank.controller;

import com.fayaz.smartbank.entity.Account;
import com.fayaz.smartbank.entity.AccountStatus;
import com.fayaz.smartbank.entity.Customer;
import com.fayaz.smartbank.entity.CustomerStatus;
import com.fayaz.smartbank.entity.KycStatus;
import com.fayaz.smartbank.entity.Transaction;
import com.fayaz.smartbank.entity.TransactionStatus;
import com.fayaz.smartbank.repository.AccountRepository;
import com.fayaz.smartbank.repository.TransactionRepository;
import com.fayaz.smartbank.service.AccountService;
import com.fayaz.smartbank.service.CustomerService;
import com.fayaz.smartbank.service.TransactionService;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final CustomerService customerService;
    private final AccountService accountService;
    private final TransactionService transactionService;
    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;

    public AdminController(
            CustomerService customerService,
            AccountService accountService,
            TransactionService transactionService,
            AccountRepository accountRepository,
            TransactionRepository transactionRepository
    ) {
        this.customerService = customerService;
        this.accountService = accountService;
        this.transactionService = transactionService;
        this.accountRepository = accountRepository;
        this.transactionRepository = transactionRepository;
    }

    // =========================================================
    // DASHBOARD
    // =========================================================

    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> dashboard() {

        Map<String, Object> data = new LinkedHashMap<>();

        data.put(
                "totalCustomers",
                customerService.countCustomers()
        );

        data.put(
                "activeCustomers",
                customerService.countByStatus(
                        CustomerStatus.ACTIVE
                )
        );

        data.put(
                "blockedCustomers",
                customerService.countByStatus(
                        CustomerStatus.BLOCKED
                )
        );

        data.put(
                "closedCustomers",
                customerService.countByStatus(
                        CustomerStatus.CLOSED
                )
        );

        data.put(
                "totalAccounts",
                accountService.countAccounts()
        );

        data.put(
                "activeAccounts",
                accountService.countByStatus(
                        AccountStatus.ACTIVE
                )
        );

        data.put(
                "frozenAccounts",
                accountService.countByStatus(
                        AccountStatus.FROZEN
                )
        );

        data.put(
                "totalTransactions",
                transactionRepository.count()
        );

        data.put(
                "completedTransactions",
                transactionRepository.countByStatus(
                        TransactionStatus.COMPLETED
                )
        );

        data.put(
                "pendingTransactions",
                transactionRepository.countByStatus(
                        TransactionStatus.PENDING
                )
        );

        data.put(
                "blockedTransactions",
                transactionRepository.countByStatus(
                        TransactionStatus.BLOCKED
                )
        );

        data.put(
                "failedTransactions",
                transactionRepository.countByStatus(
                        TransactionStatus.FAILED
                )
        );

        data.put(
                "highRiskTransactions",
                transactionRepository
                        .findByRiskScoreGreaterThanEqual(70)
                        .size()
        );

        data.put(
                "pendingKyc",
                customerService
                        .countByKycStatus(KycStatus.PENDING)
        );

        return ResponseEntity.ok(data);
    }

    // =========================================================
    // CUSTOMERS
    // =========================================================

    @GetMapping("/customers")
    public ResponseEntity<List<Map<String, Object>>> getCustomers() {

        List<Map<String, Object>> result =
                customerService.getAllCustomers()
                        .stream()
                        .map(this::customerResponse)
                        .toList();

        return ResponseEntity.ok(result);
    }

    @GetMapping("/customers/{customerId}")
    public ResponseEntity<Map<String, Object>> getCustomer(
            @PathVariable Long customerId
    ) {

        Customer customer =
                customerService.getCustomer(customerId);

        return ResponseEntity.ok(
                customerResponse(customer)
        );
    }

    @GetMapping("/customers/{customerId}/accounts")
    public ResponseEntity<List<Map<String, Object>>>
    getCustomerAccounts(
            @PathVariable Long customerId
    ) {

        List<Map<String, Object>> result =
                accountService
                        .getCustomerAccounts(customerId)
                        .stream()
                        .map(this::accountResponse)
                        .toList();

        return ResponseEntity.ok(result);
    }

    @PutMapping("/customers/{customerId}/block")
    public ResponseEntity<Map<String, Object>>
    blockCustomer(
            @PathVariable Long customerId
    ) {

        return ResponseEntity.ok(
                customerResponse(
                        customerService.blockCustomer(
                                customerId
                        )
                )
        );
    }

    @PutMapping("/customers/{customerId}/activate")
    public ResponseEntity<Map<String, Object>>
    activateCustomer(
            @PathVariable Long customerId
    ) {

        return ResponseEntity.ok(
                customerResponse(
                        customerService.activateCustomer(
                                customerId
                        )
                )
        );
    }

    @PutMapping("/customers/{customerId}/close")
    public ResponseEntity<Map<String, Object>>
    closeCustomer(
            @PathVariable Long customerId
    ) {

        return ResponseEntity.ok(
                customerResponse(
                        customerService.closeCustomer(
                                customerId
                        )
                )
        );
    }

    // =========================================================
    // ACCOUNTS
    // =========================================================

    @GetMapping("/accounts")
    public ResponseEntity<List<Map<String, Object>>>
    getAccounts() {

        List<Map<String, Object>> result =
                accountRepository.findAll()
                        .stream()
                        .map(this::accountResponse)
                        .toList();

        return ResponseEntity.ok(result);
    }

    @PutMapping("/accounts/{accountId}/freeze")
    public ResponseEntity<Map<String, Object>>
    freezeAccount(
            @PathVariable Long accountId
    ) {

        return ResponseEntity.ok(
                accountResponse(
                        accountService.freezeAccount(
                                accountId
                        )
                )
        );
    }

    @PutMapping("/accounts/{accountId}/activate")
    public ResponseEntity<Map<String, Object>>
    activateAccount(
            @PathVariable Long accountId
    ) {

        return ResponseEntity.ok(
                accountResponse(
                        accountService.activateAccount(
                                accountId
                        )
                )
        );
    }

    @PutMapping("/accounts/{accountId}/close")
    public ResponseEntity<Map<String, Object>>
    closeAccount(
            @PathVariable Long accountId
    ) {

        return ResponseEntity.ok(
                accountResponse(
                        accountService.closeAccount(
                                accountId
                        )
                )
        );
    }

    // =========================================================
    // ACCOUNT FUNDING (DEMO / OFFICER OPERATION)
    // =========================================================

    @PostMapping("/accounts/{accountId}/deposit")
    public ResponseEntity<Map<String, Object>> deposit(
            @PathVariable Long accountId,
            @RequestBody Map<String, Object> request) {
        Object amountValue = request == null ? null : request.get("amount");
        if (amountValue == null) throw new IllegalArgumentException("Deposit amount is required");
        java.math.BigDecimal amount;
        try {
            amount = new java.math.BigDecimal(amountValue.toString());
        } catch (NumberFormatException ex) {
            throw new IllegalArgumentException("Invalid deposit amount");
        }
        String description = request.get("description") == null ? "Officer deposit" : request.get("description").toString();
        return ResponseEntity.ok(transactionResponse(transactionService.deposit(accountId, amount, description)));
    }

    // =========================================================
    // TRANSACTIONS
    // =========================================================

    @GetMapping("/transactions")
    public ResponseEntity<List<Map<String, Object>>>
    getTransactions(
            @RequestParam(
                    required = false
            )
            TransactionStatus status
    ) {

        List<Transaction> transactions;

        if (status != null) {

            transactions =
                    transactionRepository.findByStatus(status);

        } else {

            transactions =
                    transactionRepository.findAll();
        }

        List<Map<String, Object>> result =
                transactions.stream()
                        .sorted(
                                Comparator.comparing(
                                        Transaction::getCreatedAt,
                                        Comparator.nullsLast(
                                                Comparator.reverseOrder()
                                        )
                                )
                        )
                        .map(this::transactionResponse)
                        .toList();

        return ResponseEntity.ok(result);
    }

    @GetMapping("/transactions/{transactionId}")
    public ResponseEntity<Map<String, Object>>
    getTransaction(
            @PathVariable Long transactionId
    ) {

        Transaction transaction =
                transactionRepository.findById(transactionId)
                        .orElseThrow(() ->
                                new IllegalArgumentException(
                                        "Transaction not found"
                                )
                        );

        return ResponseEntity.ok(
                transactionResponse(transaction)
        );
    }

    // =========================================================
    // APPROVE TRANSACTION
    // =========================================================

    @PutMapping("/transactions/{transactionId}/approve")
    public ResponseEntity<Map<String, Object>>
    approveTransaction(
            @PathVariable Long transactionId, @RequestBody(required=false) java.util.Map<String,String> override
    ) {

        Transaction transaction =
                transactionService.approvePendingTransaction(
                        transactionId, override==null?null:override.get("reason")
                );

        return ResponseEntity.ok(
                transactionResponse(transaction)
        );
    }

    // =========================================================
    // REJECT TRANSACTION
    // =========================================================

    @PutMapping("/transactions/{transactionId}/reject")
    public ResponseEntity<Map<String, Object>>
    rejectTransaction(
            @PathVariable Long transactionId,
            @RequestBody(required = false)
            Map<String, String> request
    ) {

        String reason =
                request == null
                        ? null
                        : request.get("reason");

        Transaction transaction =
                transactionService.rejectPendingTransaction(
                        transactionId,
                        reason
                );

        return ResponseEntity.ok(
                transactionResponse(transaction)
        );
    }

    // =========================================================
    // RISK ALERTS
    // =========================================================

    @GetMapping("/risk-alerts")
    public ResponseEntity<List<Map<String, Object>>>
    getRiskAlerts() {

        List<Map<String, Object>> result =
                transactionRepository
                        .findByRiskScoreGreaterThanEqual(70)
                        .stream()
                        .sorted(
                                Comparator.comparing(
                                        Transaction::getCreatedAt,
                                        Comparator.nullsLast(
                                                Comparator.reverseOrder()
                                        )
                                )
                        )
                        .map(this::transactionResponse)
                        .toList();

        return ResponseEntity.ok(result);
    }

    // =========================================================
    // KYC
    // =========================================================

    @GetMapping("/kyc/pending")
    public ResponseEntity<List<Map<String, Object>>>
    getPendingKyc() {

        List<Map<String, Object>> result =
                customerService
                        .getAllCustomers()
                        .stream()
                        .filter(customer ->
                                customer.getKycStatus()
                                        == KycStatus.PENDING
                        )
                        .map(this::customerResponse)
                        .toList();

        return ResponseEntity.ok(result);
    }

    @PutMapping("/kyc/{customerId}/verify")
    public ResponseEntity<Map<String, Object>>
    verifyKyc(
            @PathVariable Long customerId
    ) {

        return ResponseEntity.ok(
                customerResponse(
                        customerService.verifyKyc(
                                customerId
                        )
                )
        );
    }

    @PutMapping("/kyc/{customerId}/reject")
    public ResponseEntity<Map<String, Object>>
    rejectKyc(
            @PathVariable Long customerId
    ) {

        return ResponseEntity.ok(
                customerResponse(
                        customerService.rejectKyc(
                                customerId
                        )
                )
        );
    }

    // =========================================================
    // CUSTOMER RESPONSE
    // =========================================================

    private Map<String, Object> customerResponse(
            Customer customer
    ) {

        Map<String, Object> data =
                new LinkedHashMap<>();

        data.put(
                "id",
                customer.getId()
        );

        data.put(
                "customerNumber",
                customer.getCustomerNumber()
        );

        data.put(
                "fullName",
                customer.getFullName()
        );

        data.put(
                "phone",
                customer.getPhone()
        );

        data.put(
                "dateOfBirth",
                customer.getDateOfBirth()
        );

        data.put(
                "kycStatus",
                customer.getKycStatus() != null
                        ? customer.getKycStatus().name()
                        : null
        );

        data.put(
                "status",
                customer.getStatus() != null
                        ? customer.getStatus().name()
                        : null
        );

        data.put(
                "username",
                customer.getUser() != null
                        ? customer.getUser().getUsername()
                        : null
        );

        data.put(
                "email",
                customer.getUser() != null
                        ? customer.getUser().getEmail()
                        : null
        );

        data.put(
                "createdAt",
                customer.getCreatedAt()
        );

        data.put(
                "updatedAt",
                customer.getUpdatedAt()
        );

        return data;
    }

    // =========================================================
    // ACCOUNT RESPONSE
    // =========================================================

    private Map<String, Object> accountResponse(
            Account account
    ) {

        Map<String, Object> data =
                new LinkedHashMap<>();

        data.put(
                "id",
                account.getId()
        );

        data.put(
                "accountNumber",
                account.getAccountNumber()
        );

        data.put(
                "accountType",
                account.getAccountType() != null
                        ? account.getAccountType().name()
                        : null
        );

        data.put(
                "balance",
                account.getBalance()
        );

        data.put(
                "currency",
                account.getCurrency()
        );

        data.put(
                "status",
                account.getStatus() != null
                        ? account.getStatus().name()
                        : null
        );

        if (account.getCustomer() != null) {

            data.put(
                    "customerId",
                    account.getCustomer().getId()
            );

            data.put(
                    "customerNumber",
                    account.getCustomer()
                            .getCustomerNumber()
            );

            data.put(
                    "customerName",
                    account.getCustomer()
                            .getFullName()
            );
        }

        data.put(
                "createdAt",
                account.getCreatedAt()
        );

        return data;
    }

    // =========================================================
    // TRANSACTION RESPONSE
    // =========================================================

    private Map<String, Object> transactionResponse(
            Transaction transaction
    ) {

        Map<String, Object> data =
                new LinkedHashMap<>();

        data.put(
                "id",
                transaction.getId()
        );

        data.put(
                "transactionReference",
                transaction.getTransactionReference()
        );

        data.put(
                "amount",
                transaction.getAmount()
        );

        data.put(
                "description",
                transaction.getDescription()
        );

        data.put(
                "status",
                transaction.getStatus() != null
                        ? transaction.getStatus().name()
                        : null
        );

        data.put(
                "transactionType",
                transaction.getTransactionType() != null
                        ? transaction.getTransactionType().name()
                        : null
        );

        data.put(
                "riskScore",
                transaction.getRiskScore()
        );

        data.put(
                "riskReason",
                transaction.getRiskReason()
        );
        data.put("releaseAfter", transaction.getHoldUntil());
        data.put("holdUntil", transaction.getHoldUntil());
        data.put("holdMode", transaction.getHoldMode());
        data.put("releasedVia", transaction.getReleasedVia());
        data.put("failureReason", transaction.getFailureReason());

        data.put(
                "createdAt",
                transaction.getCreatedAt()
        );

        // -----------------------------------------------------
        // SOURCE ACCOUNT
        // -----------------------------------------------------

        if (transaction.getSourceAccount() != null) {

            data.put(
                    "sourceAccountId",
                    transaction.getSourceAccount().getId()
            );

            data.put(
                    "sourceAccountNumber",
                    transaction.getSourceAccount()
                            .getAccountNumber()
            );

            if (transaction.getSourceAccount()
                    .getCustomer() != null) {

                data.put(
                        "customerId",
                        transaction.getSourceAccount()
                                .getCustomer()
                                .getId()
                );

                data.put(
                        "customerName",
                        transaction.getSourceAccount()
                                .getCustomer()
                                .getFullName()
                );
            }
        }

        // -----------------------------------------------------
        // BENEFICIARY
        // -----------------------------------------------------

        if (transaction.getBeneficiary() != null) {

            data.put(
                    "beneficiaryId",
                    transaction.getBeneficiary().getId()
            );

            data.put(
                    "beneficiaryName",
                    transaction.getBeneficiary()
                            .getBeneficiaryName()
            );

            data.put(
                    "beneficiaryAccount",
                    transaction.getBeneficiary()
                            .getAccountNumber()
            );

            data.put(
                    "beneficiaryBank",
                    transaction.getBeneficiary()
                            .getBankName()
            );
        }

        return data;
    }
}