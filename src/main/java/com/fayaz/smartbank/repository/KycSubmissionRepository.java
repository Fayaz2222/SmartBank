package com.fayaz.smartbank.repository;
import com.fayaz.smartbank.entity.*;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface KycSubmissionRepository extends JpaRepository<KycSubmission,Long> {
    Optional<KycSubmission> findFirstByCustomerIdOrderByIdDesc(Long customerId);
    List<KycSubmission> findByStatusOrderBySubmittedAtAsc(KycSubmissionStatus status);
}
