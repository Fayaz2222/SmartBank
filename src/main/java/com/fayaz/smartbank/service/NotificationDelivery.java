package com.fayaz.smartbank.service;
import com.fayaz.smartbank.repository.CustomerNotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class NotificationDelivery {
    private final CustomerNotificationRepository notifications;
    private final MailService mail;
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(NotificationDelivery.class);

    // The feed is committed with the transfer; delivery retries independently of balances.
    @Scheduled(fixedDelay = 15000)
    public void deliver() {
        if (!mail.isConfigured()) return;
        for (var n : notifications.findTop20BySentAtIsNullAndNextAttemptAtBeforeAndEmailAttemptsLessThanOrderByCreatedAtAsc(LocalDateTime.now(), 5)) {
            try {
                mail.send(n.getEmail(), "SmartBank: " + n.getTitle(), n.getMessage() + "\nNever share your OTP or password.");
                n.setSentAt(LocalDateTime.now());
            } catch (RuntimeException ex) {
                log.warn("Notification {} email delivery failed", n.getId());
                n.setEmailAttempts(n.getEmailAttempts() + 1);
                n.setNextAttemptAt(LocalDateTime.now().plusMinutes(5L * n.getEmailAttempts()));
            }
            notifications.recordDelivery(n.getId(), n.getSentAt(), n.getEmailAttempts(), n.getNextAttemptAt());
        }
    }
}
