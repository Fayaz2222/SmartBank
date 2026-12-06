package com.fayaz.smartbank.repository;

import com.fayaz.smartbank.entity.Transaction;
import com.fayaz.smartbank.entity.TransactionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface TransactionRepository
        extends JpaRepository<Transaction, Long> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Transaction t where t.transactionReference = :reference")
    Optional<Transaction> findReferenceForUpdate(@Param("reference") String reference);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Transaction t where t.id = :id")
    Optional<Transaction> findForUpdate(@Param("id") Long id);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("select t from Transaction t where t.cancelTokenHash = :hash")
    Optional<Transaction> findCancelForUpdate(@Param("hash") String hash);

    @Query("select t.id from Transaction t where t.status in :statuses and (t.holdUntil <= :now or t.holdUntil is null)")
    List<Long> findDueHolds(@Param("statuses") List<TransactionStatus> statuses, @Param("now") LocalDateTime now);

    boolean existsByBeneficiaryIdAndStatusAndAmountGreaterThanEqual(Long beneficiaryId, TransactionStatus status, java.math.BigDecimal amount);

    Optional<Transaction> findByTransactionReference(
            String transactionReference
    );

    List<Transaction>
    findBySourceAccountIdOrderByCreatedAtDesc(
            Long accountId
    );

    @Query("select t from Transaction t where t.sourceAccount.id = :accountId or (t.destinationAccount.id = :accountId and t.status = com.fayaz.smartbank.entity.TransactionStatus.COMPLETED) order by t.createdAt desc")
    List<Transaction> findByAccountIdIncludingIncoming(@Param("accountId") Long accountId);

    List<Transaction> findByStatus(
            TransactionStatus status
    );

    List<Transaction>
    findByStatusOrderByCreatedAtDesc(
            TransactionStatus status
    );

    List<Transaction>
    findAllByOrderByCreatedAtDesc();

    List<Transaction>
    findByRiskScoreGreaterThanEqual(
            Integer riskScore
    );

    boolean existsByTransactionReference(
            String transactionReference
    );

    long countBySourceAccountIdAndCreatedAtAfter(
            Long accountId,
            LocalDateTime time
    );

    long countByStatus(
            TransactionStatus status
    );

    long countByRiskScoreGreaterThanEqual(
            Integer riskScore
    );

    @Query("select avg(t.amount) from Transaction t where t.sourceAccount.id = :accountId and t.status = com.fayaz.smartbank.entity.TransactionStatus.COMPLETED")
    Double averageCompletedAmount(@Param("accountId") Long accountId);

    long countBySourceAccountIdAndStatus(Long accountId, TransactionStatus status);
}
