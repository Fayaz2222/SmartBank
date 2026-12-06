package com.fayaz.smartbank.repository;

import com.fayaz.smartbank.entity.LedgerEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LedgerEntryRepository
        extends JpaRepository<LedgerEntry, Long> {

    @org.springframework.data.jpa.repository.Query("select sum(e.amount) from LedgerEntry e where e.account.id = :id and e.entryType = com.fayaz.smartbank.entity.LedgerEntryType.DEBIT and e.transaction.transactionType = com.fayaz.smartbank.entity.TransactionType.TRANSFER and e.createdAt >= :start and e.createdAt < :end")
    java.math.BigDecimal dailyTransferTotal(@org.springframework.data.repository.query.Param("id") Long id,
        @org.springframework.data.repository.query.Param("start") java.time.LocalDateTime start,
        @org.springframework.data.repository.query.Param("end") java.time.LocalDateTime end);

    List<LedgerEntry> findByAccountIdOrderByCreatedAtDesc(
            Long accountId
    );

    List<LedgerEntry> findByTransactionId(
            Long transactionId
    );
}