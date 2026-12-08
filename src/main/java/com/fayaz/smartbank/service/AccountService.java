package com.fayaz.smartbank.service;

import com.fayaz.smartbank.entity.Account;
import com.fayaz.smartbank.entity.AccountStatus;
import com.fayaz.smartbank.repository.AccountRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@Transactional
public class AccountService {

    private final AccountRepository accountRepository;

    public AccountService(AccountRepository accountRepository) {
        this.accountRepository = accountRepository;
    }

    public Account getAccount(Long accountId) {
        return accountRepository.findById(accountId)
                .orElseThrow(() ->
                        new RuntimeException("Account not found"));
    }

    public List<Account> getCustomerAccounts(Long customerId) {
        return accountRepository.findByCustomerId(customerId);
    }

    public Account getAccountByNumber(String accountNumber) {
        return accountRepository.findByAccountNumber(accountNumber)
                .orElseThrow(() ->
                        new RuntimeException("Account not found"));
    }

    public BigDecimal getBalance(Long accountId) {
        return getAccount(accountId).getBalance();
    }

    public Account getAccountForCustomer(Long accountId, Long customerId) {
        Account account = getAccount(accountId);
        if (account.getCustomer() == null || !account.getCustomer().getId().equals(customerId)) {
            throw new org.springframework.security.access.AccessDeniedException("You are not authorized to access this account");
        }
        CustomerService.requireVerified(account.getCustomer());
        return account;
    }

    public Account freezeAccount(Long accountId) {

        Account account = getAccount(accountId);

        if (account.getStatus() == AccountStatus.CLOSED) {
            throw new RuntimeException(
                    "Closed account cannot be frozen"
            );
        }

        account.setStatus(AccountStatus.FROZEN);

        return accountRepository.save(account);
    }

    public Account activateAccount(Long accountId) {

        Account account = getAccount(accountId);
        CustomerService.requireVerified(account.getCustomer());

        if (account.getStatus() == AccountStatus.CLOSED) {
            throw new RuntimeException(
                    "Closed account cannot be activated"
            );
        }

        account.setStatus(AccountStatus.ACTIVE);

        return accountRepository.save(account);
    }

    public Account closeAccount(Long accountId) {

        Account account = getAccount(accountId);

        if (account.getBalance()
                .compareTo(BigDecimal.ZERO) != 0) {

            throw new RuntimeException(
                    "Account cannot be closed while balance is not zero"
            );
        }

        account.setStatus(AccountStatus.CLOSED);

        return accountRepository.save(account);
    }

    public long countAccounts() {
        return accountRepository.count();
    }

    public long countByStatus(AccountStatus status) {
        return accountRepository.countByStatus(status);
    }
}