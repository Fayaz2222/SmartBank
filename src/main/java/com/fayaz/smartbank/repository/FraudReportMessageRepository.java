package com.fayaz.smartbank.repository;

import com.fayaz.smartbank.entity.FraudReportMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FraudReportMessageRepository extends JpaRepository<FraudReportMessage, Long> {
    List<FraudReportMessage> findByReportIdOrderByCreatedAtAsc(Long reportId);
}
