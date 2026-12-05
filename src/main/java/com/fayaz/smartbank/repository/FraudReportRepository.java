package com.fayaz.smartbank.repository;

import com.fayaz.smartbank.entity.FraudReport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FraudReportRepository extends JpaRepository<FraudReport, Long> {
    List<FraudReport> findByReporterUserIdOrderByCreatedAtDesc(Long reporterUserId);

    List<FraudReport> findAllByOrderByCreatedAtDesc();
}
