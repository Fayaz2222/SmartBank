package com.fayaz.smartbank.service;
import com.fayaz.smartbank.entity.*;
import com.fayaz.smartbank.repository.AuditEventRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;

@Service @RequiredArgsConstructor
public class AuditEventService {
    private final AuditEventRepository events;
    public void record(User actor,String action,KycSubmission submission,String ip,String details) {
        events.save(AuditEvent.builder().actorId(actor.getId()).actorRole(actor.getRole().name())
                .action(action).customerId(submission.getCustomerId()).submissionId(submission.getId())
                .occurredAt(LocalDateTime.now()).ipAddress(ip==null?null:ip.substring(0,Math.min(64,ip.length())))
                .details(details).build());
    }
}
