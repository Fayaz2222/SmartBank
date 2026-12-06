package com.fayaz.smartbank.repository;
import com.fayaz.smartbank.entity.CustomerNotification;
import org.springframework.data.jpa.repository.*;
import java.util.Optional;
import java.util.List;
import java.time.LocalDateTime;
public interface CustomerNotificationRepository extends JpaRepository<CustomerNotification,Long> {
    List<CustomerNotification> findTop100ByCustomerIdOrderByCreatedAtDesc(Long customerId);
    Optional<CustomerNotification> findByIdAndCustomerId(Long id, Long customerId);
    @Modifying
    @org.springframework.transaction.annotation.Transactional
    @Query("update CustomerNotification n set n.readAt = :now where n.id = :id and n.customerId = :customerId")
    int markRead(@org.springframework.data.repository.query.Param("id") Long id, @org.springframework.data.repository.query.Param("customerId") Long customerId, @org.springframework.data.repository.query.Param("now") LocalDateTime now);

    @Modifying
    @org.springframework.transaction.annotation.Transactional
    @Query("update CustomerNotification n set n.sentAt = :sent, n.emailAttempts = :attempts, n.nextAttemptAt = :next where n.id = :id")
    void recordDelivery(@org.springframework.data.repository.query.Param("id") Long id,
        @org.springframework.data.repository.query.Param("sent") LocalDateTime sent,
        @org.springframework.data.repository.query.Param("attempts") int attempts,
        @org.springframework.data.repository.query.Param("next") LocalDateTime next);

    List<CustomerNotification> findTop20BySentAtIsNullAndNextAttemptAtBeforeAndEmailAttemptsLessThanOrderByCreatedAtAsc(LocalDateTime now, int attempts);
}
