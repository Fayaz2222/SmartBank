package com.fayaz.smartbank.controller;

import com.fayaz.smartbank.dto.TransferRequest;
import com.fayaz.smartbank.dto.TransferResponse;
import com.fayaz.smartbank.entity.*;
import com.fayaz.smartbank.repository.TransactionRepository;
import com.fayaz.smartbank.service.CustomerService;
import com.fayaz.smartbank.service.AccountService;
import com.fayaz.smartbank.service.TransactionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/transactions")
@RequiredArgsConstructor
public class TransactionController {
    private final TransactionService transactionService;
    private final TransactionRepository transactionRepository;
    private final CustomerService customerService;
    private final AccountService accountService;
    private final com.fayaz.smartbank.repository.TransferAuditRepository audits;

    @PostMapping("/transfer")
    public ResponseEntity<TransferResponse> transfer(@Valid @RequestBody TransferRequest request, Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof User user) || user.getRole() != Role.CUSTOMER || user.getStatus() != UserStatus.ACTIVE)
            throw new org.springframework.security.access.AccessDeniedException("Active customer access required");
        CustomerService.requireVerified(customerService.getCustomerByUserId(user.getId()));
        return ResponseEntity.ok(transactionService.transfer(request, user));
    }

    @PostMapping("/reference/{reference}/confirm")
    public ResponseEntity<TransferResponse> confirmHeldTransfer(
            @PathVariable String reference,
            @Valid @RequestBody OtpConfirmationRequest request,
            Authentication authentication) {
        if (isOfficer(authentication)) {
            throw new org.springframework.security.access.AccessDeniedException("Customer confirmation is required for this operation");
        }
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) {
            throw new org.springframework.security.access.AccessDeniedException("Authentication required");
        }
        return ResponseEntity.ok(transactionService.confirmTransfer(reference, request.otp(), user));
    }

    @PostMapping("/reference/{reference}/otp")
    public ResponseEntity<?> requestOtp(@PathVariable String reference, Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof User user))
            throw new org.springframework.security.access.AccessDeniedException("Authentication required");
        return ResponseEntity.ok(java.util.Map.of("method", transactionService.requestTransferOtp(reference,user)));
    }

    @PostMapping("/reference/{reference}/cancel")
    public void cancel(@PathVariable String reference, Authentication authentication) {
        if(authentication==null || !(authentication.getPrincipal() instanceof User user)) throw new org.springframework.security.access.AccessDeniedException("Authentication required");
        transactionService.cancelHold(reference,user);
    }

    @GetMapping("/reference/{reference}/audit")
    public List<TransferAudit> audit(@PathVariable String reference, Authentication authentication) {
        if (!isOfficer(authentication)) throw new org.springframework.security.access.AccessDeniedException("Officer access required");
        return audits.findByReferenceOrderByOccurredAtAsc(reference);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Transaction> getTransaction(@PathVariable Long id, Authentication authentication) {
        Transaction tx = transactionService.getTransaction(id);
        assertTransactionAccess(tx, authentication);
        return ResponseEntity.ok(tx);
    }

    @GetMapping("/reference/{reference}")
    public ResponseEntity<Transaction> getByReference(@PathVariable String reference, Authentication authentication) {
        Transaction tx = transactionService.getByReference(reference);
        assertTransactionAccess(tx, authentication);
        return ResponseEntity.ok(tx);
    }

    @GetMapping("/account/{accountId}")
    public ResponseEntity<?> getAccountTransactions(@PathVariable Long accountId, Authentication authentication) {
        if (isOfficer(authentication)) return ResponseEntity.ok(transactionService.getAccountTransactions(accountId));
        accountService.getAccountForCustomer(accountId, currentCustomerId(authentication));
        List<TransactionView> views = transactionService.getAccountTransactions(accountId).stream()
                .map(tx -> toView(tx, accountId))
                .toList();
        return ResponseEntity.ok(views);
    }

    private TransactionView toView(Transaction tx, Long accountId) {
        boolean received = tx.getDestinationAccount() != null && accountId.equals(tx.getDestinationAccount().getId());
        String counterparty = received
                ? (tx.getSourceAccount() == null ? null : tx.getSourceAccount().getAccountNumber())
                : (tx.getDestinationAccount() == null ? null : tx.getDestinationAccount().getAccountNumber());
        return new TransactionView(
                tx.getId(), tx.getTransactionReference(), tx.getTransactionType(), tx.getAmount(),
                tx.getDescription(), tx.getStatus(), tx.getRiskScore(), tx.getRiskReason(),
                tx.getCreatedAt(), received || tx.getTransactionType() == TransactionType.DEPOSIT ? "RECEIVED" : "SENT", counterparty,
                tx.getBeneficiary() == null ? null : tx.getBeneficiary().getBeneficiaryName(), tx.getHoldUntil(), tx.getHoldUntil(), tx.getHoldMode(), tx.getReleasedVia(), tx.getFailureReason());
    }

    @GetMapping("/status/{status}")
    public ResponseEntity<List<Transaction>> getByStatus(@PathVariable TransactionStatus status, Authentication authentication) {
        if (!isOfficer(authentication)) throw new org.springframework.security.access.AccessDeniedException("Officer access required");
        return ResponseEntity.ok(transactionService.getByStatus(status));
    }

    @GetMapping("/high-risk")
    public ResponseEntity<List<Transaction>> getHighRiskTransactions(Authentication authentication) {
        if (!isOfficer(authentication)) throw new org.springframework.security.access.AccessDeniedException("Officer access required");
        return ResponseEntity.ok(transactionService.getHighRiskTransactions());
    }

    @GetMapping("/stats")
    public ResponseEntity<TransactionStatsResponse> getTransactionStats(Authentication authentication) {
        if (!isOfficer(authentication)) throw new org.springframework.security.access.AccessDeniedException("Officer access required");
        return ResponseEntity.ok(new TransactionStatsResponse(
                transactionRepository.count(),
                transactionRepository.countByStatus(TransactionStatus.COMPLETED),
                transactionRepository.countByStatus(TransactionStatus.PENDING),
                transactionRepository.countByStatus(TransactionStatus.BLOCKED),
                transactionRepository.countByStatus(TransactionStatus.FAILED),
                transactionRepository.countByStatus(TransactionStatus.PROCESSING)));
    }

    private void assertTransactionAccess(Transaction tx, Authentication authentication) {
        if (isOfficer(authentication)) return;
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) throw new org.springframework.security.access.AccessDeniedException("Authentication required");
        Long customerId = CustomerService.requireVerified(customerService.getCustomerByUserId(user.getId())).getId();
        boolean sourceOwned = tx.getSourceAccount() != null && tx.getSourceAccount().getCustomer() != null && customerId.equals(tx.getSourceAccount().getCustomer().getId());
        boolean destinationOwned = tx.getStatus() == TransactionStatus.COMPLETED && tx.getDestinationAccount() != null && tx.getDestinationAccount().getCustomer() != null && customerId.equals(tx.getDestinationAccount().getCustomer().getId());
        if (!sourceOwned && !destinationOwned) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND,"Transaction not found");
        }
    }
    private Long currentCustomerId(Authentication a) {
        if (a == null || !(a.getPrincipal() instanceof User user)) throw new org.springframework.security.access.AccessDeniedException("Authentication required");
        return CustomerService.requireVerified(customerService.getCustomerByUserId(user.getId())).getId();
    }
    private boolean isOfficer(Authentication a) {
        return a != null && a.getAuthorities().stream().anyMatch(x -> "ROLE_BANK_OFFICER".equals(x.getAuthority()));
    }
    public record TransactionView(
            Long id, String transactionReference, TransactionType transactionType, java.math.BigDecimal amount,
            String description, TransactionStatus status, Integer riskScore, String riskReason,
            java.time.LocalDateTime createdAt, String direction, String counterpartyAccountNumber, String beneficiaryName, java.time.LocalDateTime releaseAfter, java.time.LocalDateTime holdUntil, HoldMode holdMode, ReleasedVia releasedVia, String failureReason
    ) {}

    public record OtpConfirmationRequest(
            String otp
    ) {}

    public record TransactionStatsResponse(long total, long completed, long pending, long blocked, long failed, long processing) {}
}
