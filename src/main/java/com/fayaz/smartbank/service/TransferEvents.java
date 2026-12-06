package com.fayaz.smartbank.service;
import com.fayaz.smartbank.entity.*;
import com.fayaz.smartbank.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.context.request.*;
import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class TransferEvents {
    private final TransferAuditRepository audits;
    private final CustomerNotificationRepository notifications;

    public void audit(Transaction tx, String action, String details, boolean system) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        User actor = !system && auth != null && auth.getPrincipal() instanceof User u ? u : null;
        var attributes = RequestContextHolder.getRequestAttributes();
        String ip = attributes instanceof ServletRequestAttributes r ? r.getRequest().getRemoteAddr() : null;
        audits.save(TransferAudit.builder().reference(tx.getTransactionReference())
                .actorId(actor == null ? null : actor.getId())
                .actorRole(actor == null ? "SYSTEM" : actor.getRole().name())
                .actorName(actor==null?null:actor.getUsername()).action(action).details(details == null ? null : details.substring(0, Math.min(details.length(), 500)))
                .ip(ip).occurredAt(LocalDateTime.now()).build());
    }

    public void notifyCustomer(Account account, Transaction tx, String title, String message) {
        if (account == null || account.getCustomer() == null || account.getCustomer().getUser() == null) return;
        var customer = account.getCustomer();
        notifications.save(CustomerNotification.builder().customerId(customer.getId())
            .email(customer.getUser().getEmail()).reference(tx.getTransactionReference())
            .title(title).message(message + " Reference: " + tx.getTransactionReference())
            .createdAt(LocalDateTime.now()).nextAttemptAt(LocalDateTime.now()).build());
    }
}
