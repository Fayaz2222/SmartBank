package com.fayaz.smartbank.service;
import com.fayaz.smartbank.entity.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.stereotype.Component;
import java.time.*;
import java.math.BigDecimal;
@Component
public class HoldPolicy {
 @Value("${smartbank.hold.new-payee-window-hours:24}") long newPayeeHours;
 @Value("${smartbank.hold.new-payee-amount:10000.00}") BigDecimal newPayeeAmount;
 @Value("${smartbank.hold.medium-hold-minutes:120}") long mediumMinutes;
 @Value("${smartbank.hold.high-hold-hours:24}") long highHours;
 @Value("${smartbank.otp.expiry-minutes:5}") long otpMinutes;
 @Value("${smartbank.otp.max-attempts:5}") int maxAttempts;
 @Value("${smartbank.otp.resend-cooldown-seconds:60}") long resendSeconds;
 @Bean public Clock holdClock() { return Clock.systemDefaultZone(); }
 public boolean newPayee(LocalDateTime created, LocalDateTime now) {
   return created != null && !created.isBefore(now.minusHours(newPayeeHours));
 }
 public boolean largeNewPayee(boolean isNew, BigDecimal amount) { return isNew && amount.compareTo(newPayeeAmount)>=0; }
 public Decision decide(RiskLevel level, boolean verification, boolean largeNew, LocalDateTime now) {
   if(level==RiskLevel.HIGH) return new Decision(TransactionStatus.BLOCKED, HoldMode.MANUAL_RELEASE, now.plusHours(highHours));
   if(level==RiskLevel.MEDIUM || verification || largeNew) return new Decision(TransactionStatus.PENDING, HoldMode.AUTO_RELEASE, now.plusMinutes(mediumMinutes));
   return new Decision(TransactionStatus.COMPLETED,null,null);
 }
 public record Decision(TransactionStatus status, HoldMode mode, LocalDateTime until) {}
}
