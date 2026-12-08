package com.fayaz.smartbank.repository;
import com.fayaz.smartbank.entity.AuditEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface AuditEventRepository extends JpaRepository<AuditEvent,Long> {
    List<AuditEvent> findBySubmissionIdOrderByOccurredAtAsc(Long submissionId);
}
