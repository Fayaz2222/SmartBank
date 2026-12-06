package com.fayaz.smartbank.service;

import com.fayaz.smartbank.dto.TransferRequest;
import com.fayaz.smartbank.entity.*;
import com.fayaz.smartbank.repository.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import org.mockito.ArgumentCaptor;

@SpringBootTest
class TransferPersistenceTest {
    @Autowired TransactionService transfers;
    @Autowired UserRepository users;
    @Autowired CustomerRepository customers;
    @Autowired AccountRepository accounts;
    @Autowired BeneficiaryRepository beneficiaries;
    @Autowired TransactionRepository transactions;
    @Autowired CustomerNotificationRepository notices;
    @Autowired TransferAuditRepository audit;
    @Autowired TransferOtpRepository otps;
    @MockitoBean MailService mail;

    @Test
    void otpFlowPersistsFailedAttemptThenDebitsExactlyOnce() {
        String id = UUID.randomUUID().toString().substring(0,8);
        User user = users.save(User.builder().username("test_"+id).email(id+"@example.test")
                .password("unused").role(Role.CUSTOMER).status(UserStatus.ACTIVE).build());
        Customer customer = customers.save(Customer.builder().user(user).customerNumber("TEST"+id)
                .fullName("Test Customer").phone("9999999999").dateOfBirth(LocalDate.of(1990,1,1))
                .kycStatus(KycStatus.VERIFIED).status(CustomerStatus.ACTIVE).build());
        Account source = accounts.save(Account.builder().customer(customer).accountNumber("SRC"+id)
                .accountType(AccountType.SAVINGS).balance(new BigDecimal("5000.00")).build());
        Beneficiary payee = beneficiaries.save(Beneficiary.builder().customer(customer)
                .beneficiaryName("Test Payee").accountNumber("DST"+id).bankName("Test Bank").ifscCode("SBNK0000001").build());
        // New device + new beneficiary = 45, requiring verification without a cooling hold.
        var held = transfers.transfer(new TransferRequest(source.getId(),payee.getId(),new BigDecimal("100.00"),"Test payment","TEST-"+id),user);
        assertEquals("PENDING_VERIFICATION", held.status());
        assertEquals(new BigDecimal("5000.00"),accounts.findById(source.getId()).orElseThrow().getBalance());
        transfers.requestTransferOtp(held.transactionReference(),user);
        ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
        verify(mail).send(eq(user.getEmail()),eq("SmartBank transfer verification"),body.capture());
        String otp = body.getValue().split("\\n")[0].substring("Code: ".length());
        assertTrue(otp.matches("[0-9]{6}"));
        String wrong = otp.equals("000000") ? "111111" : "000000";
        assertThrows(TransactionService.InvalidOtpException.class, () -> transfers.confirmTransfer(held.transactionReference(),wrong,user));
        assertEquals(1,otps.findFirstByTransactionIdOrderByIdDesc(transactions.findByTransactionReference(held.transactionReference()).orElseThrow().getId()).orElseThrow().getAttempts());
        try(var pool=java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var start=new java.util.concurrent.CountDownLatch(1);
            java.util.concurrent.Callable<Boolean> release=()->{start.await();try{return "COMPLETED".equals(transfers.confirmTransfer(held.transactionReference(),otp,user).status());}catch(IllegalStateException ex){return false;}};
            var first=pool.submit(release);var second=pool.submit(release);start.countDown();
            assertNotEquals(first.get(10,java.util.concurrent.TimeUnit.SECONDS),second.get(10,java.util.concurrent.TimeUnit.SECONDS));
        } catch(Exception ex){throw new AssertionError(ex);}
        assertThrows(IllegalStateException.class, () -> transfers.confirmTransfer(held.transactionReference(),otp,user));
        assertEquals(new BigDecimal("4900.00"),accounts.findById(source.getId()).orElseThrow().getBalance());
        assertTrue(notices.findTop100ByCustomerIdOrderByCreatedAtDesc(customer.getId()).stream().anyMatch(n->n.getTitle().equals("Debit completed")));
        assertTrue(audit.findByReferenceOrderByOccurredAtAsc(held.transactionReference()).stream().anyMatch(a->a.getAction().equals("CUSTOMER_OTP_VERIFIED")));
    }
}
