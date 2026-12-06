package com.fayaz.smartbank.service;

import com.fayaz.smartbank.entity.*;
import com.fayaz.smartbank.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import java.time.LocalDateTime;
import java.util.Optional;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;

class TransactionSecurityTest {
    private TransactionRepository txs;
    private PasswordEncoder encoder;
    private MailService mail;
    private TransactionService service;
    private User user;
    private Transaction tx;
    private AccountRepository accounts;
    private LedgerEntryRepository ledger;

    @BeforeEach
    void setup() {
        txs = mock(TransactionRepository.class);
        encoder = mock(PasswordEncoder.class);
        mail = mock(MailService.class);
        accounts = mock(AccountRepository.class);
        ledger = mock(LedgerEntryRepository.class);
        service = new TransactionService(accounts, mock(BeneficiaryRepository.class),
            mock(CustomerRepository.class), mock(DeviceRepository.class), txs,
            ledger, mock(RiskAssessmentRepository.class),
            new RiskAssessmentService(), encoder, mail, mock(TransferEvents.class));
        org.springframework.test.util.ReflectionTestUtils.setField(service,"entityManager",mock(jakarta.persistence.EntityManager.class));
        user = User.builder().id(1L).role(Role.CUSTOMER).status(UserStatus.ACTIVE).email("test@example.com").build();
        var customer = Customer.builder().id(1L).user(user).build();
        var account = Account.builder().id(1L).customer(customer).build();
        customer.setStatus(CustomerStatus.ACTIVE);
        account.setStatus(AccountStatus.ACTIVE);
        account.setBalance(new java.math.BigDecimal("100000"));
        org.springframework.test.util.ReflectionTestUtils.setField(service,"dailyLimit",new java.math.BigDecimal("100000"));
        tx = Transaction.builder().id(1L).transactionReference("REF").sourceAccount(account)
            .riskScore(70).status(TransactionStatus.BLOCKED).amount(new java.math.BigDecimal("2000"))
            .beneficiary(Beneficiary.builder().status(BeneficiaryStatus.ACTIVE).accountNumber("OTHER").build()).build();
        when(txs.findReferenceForUpdate("REF")).thenReturn(Optional.of(tx));
        when(txs.findForUpdate(1L)).thenReturn(Optional.of(tx));
    }

    @Test
    void highRiskCanNeverUseCustomerOtpOrPassword() {
        assertThrows(IllegalStateException.class, () -> service.confirmTransfer("REF","123456",user));
        assertThrows(IllegalStateException.class, () -> service.requestTransferOtp("REF",user));
        verifyNoInteractions(accounts,encoder,mail);
        assertEquals(TransactionStatus.BLOCKED,tx.getStatus());
    }

    @Test
    void pendingCannotUsePasswordOrUnissuedOtp() {
        tx.setStatus(TransactionStatus.PENDING); tx.setRiskScore(40);
        assertThrows(IllegalStateException.class, () -> service.confirmTransfer("REF","password",user));
        verifyNoInteractions(accounts,encoder);
    }

    @Test
    void coolingCannotBeBypassedByCustomerOrOfficer() {
        tx.setStatus(TransactionStatus.PENDING); tx.setRiskScore(40);
        tx.setReleaseAfter(LocalDateTime.now().plusHours(2));
        assertThrows(IllegalStateException.class, () -> service.requestTransferOtp("REF",user));
        assertThrows(IllegalStateException.class, () -> service.confirmTransfer("REF","123456",user));
        assertThrows(IllegalStateException.class, () -> service.approvePendingTransaction(1L));
        verifyNoInteractions(accounts,encoder,mail);
    }

    @Test
    void fifthInvalidOtpClearsChallenge() {
        tx.setStatus(TransactionStatus.PENDING); tx.setRiskScore(40);
        tx.setOtpHash("hash"); tx.setOtpExpiresAt(LocalDateTime.now().plusMinutes(3)); tx.setOtpAttempts(4);
        assertThrows(TransactionService.InvalidOtpException.class, () -> service.confirmTransfer("REF","123456",user));
        assertEquals(5,tx.getOtpAttempts());
        assertNull(tx.getOtpHash());
        verifyNoInteractions(accounts);
    }

    @Test
    void anotherCustomerCannotAccessOtp() {
        tx.setStatus(TransactionStatus.PENDING); tx.setRiskScore(40);
        User other = User.builder().id(2L).role(Role.CUSTOMER).status(UserStatus.ACTIVE).build();
        assertThrows(org.springframework.security.access.AccessDeniedException.class, () -> service.requestTransferOtp("REF",other));
        verifyNoInteractions(mail,accounts);
    }

    @Test
    void validOtpCompletesOnlyOnceAndInvalidatesChallenge() {
        tx.setStatus(TransactionStatus.PENDING); tx.setRiskScore(40);
        tx.setOtpHash("hash"); tx.setOtpExpiresAt(LocalDateTime.now().plusMinutes(3));
        when(encoder.matches("123456","hash")).thenReturn(true);
        when(accounts.findByIdForUpdate(1L)).thenReturn(Optional.of(tx.getSourceAccount()));
        when(accounts.findByAccountNumber("OTHER")).thenReturn(Optional.empty());
        var result = service.confirmTransfer("REF","123456",user);
        assertEquals("COMPLETED",result.status());
        assertEquals(new java.math.BigDecimal("98000"),tx.getSourceAccount().getBalance());
        assertNull(tx.getOtpHash());
        assertThrows(IllegalStateException.class, () -> service.confirmTransfer("REF","123456",user));
        verify(ledger,times(1)).save(any(LedgerEntry.class));
    }

    @Test
    void officerReleaseCannotExceedDailyLimit() {
        when(accounts.findByIdForUpdate(1L)).thenReturn(Optional.of(tx.getSourceAccount()));
        when(ledger.dailyTransferTotal(eq(1L),any(),any())).thenReturn(new java.math.BigDecimal("99000"));
        assertThrows(IllegalStateException.class, () -> service.approvePendingTransaction(1L));
        verify(ledger,never()).save(any(LedgerEntry.class));
        assertEquals(TransactionStatus.BLOCKED,tx.getStatus());
    }
}
