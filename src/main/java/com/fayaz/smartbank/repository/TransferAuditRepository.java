package com.fayaz.smartbank.repository;
import com.fayaz.smartbank.entity.TransferAudit;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface TransferAuditRepository extends JpaRepository<TransferAudit, Long> {
    List<TransferAudit> findByReferenceOrderByOccurredAtAsc(String reference);
}
