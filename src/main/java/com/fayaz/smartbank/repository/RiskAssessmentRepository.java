package com.fayaz.smartbank.repository;

import com.fayaz.smartbank.entity.RiskAssessment;
import com.fayaz.smartbank.entity.RiskLevel;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RiskAssessmentRepository
        extends JpaRepository<RiskAssessment, Long> {

    Optional<RiskAssessment> findByTransactionId(Long transactionId);

    List<RiskAssessment> findByRiskLevel(RiskLevel riskLevel);

    List<RiskAssessment> findByRequiresVerificationTrue();

    List<RiskAssessment> findByRiskScoreGreaterThanEqual(
        Integer riskScore
    );
}