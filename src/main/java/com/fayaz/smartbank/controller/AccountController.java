package com.fayaz.smartbank.controller;

import com.fayaz.smartbank.entity.Account;
import com.fayaz.smartbank.entity.User;
import com.fayaz.smartbank.service.AccountService;
import com.fayaz.smartbank.service.CustomerService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/accounts")
@RequiredArgsConstructor
public class AccountController {
    private final AccountService accountService;
    private final CustomerService customerService;

    @GetMapping("/{accountId}")
    public ResponseEntity<Account> getAccount(@PathVariable Long accountId, Authentication authentication) {
        if (isOfficer(authentication)) return ResponseEntity.ok(accountService.getAccount(accountId));
        Long customerId = currentCustomerId(authentication);
        return ResponseEntity.ok(accountService.getAccountForCustomer(accountId, customerId));
    }

    @GetMapping("/customer/{customerId}")
    public ResponseEntity<List<Account>> getCustomerAccounts(@PathVariable Long customerId, Authentication authentication) {
        if (!isOfficer(authentication)) assertOwner(customerId, currentCustomerId(authentication));
        return ResponseEntity.ok(accountService.getCustomerAccounts(customerId));
    }

    @GetMapping("/number/{accountNumber}")
    public ResponseEntity<Account> getAccountByNumber(@PathVariable String accountNumber, Authentication authentication) {
        Account account = accountService.getAccountByNumber(accountNumber);
        if (!isOfficer(authentication)) assertOwner(account.getCustomer().getId(), currentCustomerId(authentication));
        return ResponseEntity.ok(account);
    }

    @GetMapping("/{accountId}/balance")
    public ResponseEntity<BigDecimal> getBalance(@PathVariable Long accountId, Authentication authentication) {
        if (!isOfficer(authentication)) accountService.getAccountForCustomer(accountId, currentCustomerId(authentication));
        return ResponseEntity.ok(accountService.getBalance(accountId));
    }

    @PutMapping("/{accountId}/freeze")
    @PreAuthorize("hasRole('BANK_OFFICER')")
    public ResponseEntity<Account> freezeAccount(@PathVariable Long accountId) {
        return ResponseEntity.ok(accountService.freezeAccount(accountId));
    }

    @PutMapping("/{accountId}/activate")
    @PreAuthorize("hasRole('BANK_OFFICER')")
    public ResponseEntity<Account> activateAccount(@PathVariable Long accountId) {
        return ResponseEntity.ok(accountService.activateAccount(accountId));
    }

    @PutMapping("/{accountId}/close")
    @PreAuthorize("hasRole('BANK_OFFICER')")
    public ResponseEntity<Account> closeAccount(@PathVariable Long accountId) {
        return ResponseEntity.ok(accountService.closeAccount(accountId));
    }

    private boolean isOfficer(Authentication a) {
        return a != null && a.getAuthorities().stream().anyMatch(x -> "ROLE_BANK_OFFICER".equals(x.getAuthority()));
    }
    private Long currentCustomerId(Authentication a) {
        if (a == null || !(a.getPrincipal() instanceof User user)) throw new org.springframework.security.access.AccessDeniedException("Authentication required");
        return CustomerService.requireVerified(customerService.getCustomerByUserId(user.getId())).getId();
    }
    private void assertOwner(Long requested, Long actual) {
        if (!requested.equals(actual)) throw new org.springframework.security.access.AccessDeniedException("You are not authorized to access this customer data");
    }
}
