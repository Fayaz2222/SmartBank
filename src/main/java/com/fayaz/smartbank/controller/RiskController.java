package com.fayaz.smartbank.controller;

import com.fayaz.smartbank.entity.RiskAssessment;
import com.fayaz.smartbank.entity.RiskLevel;
import com.fayaz.smartbank.entity.Transaction;
import com.fayaz.smartbank.repository.RiskAssessmentRepository;
import com.fayaz.smartbank.repository.TransactionRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/risk")
public class RiskController {

    private final RiskAssessmentRepository riskAssessmentRepository;
    private final TransactionRepository transactionRepository;

    public RiskController(
            RiskAssessmentRepository riskAssessmentRepository,
            TransactionRepository transactionRepository) {

        this.riskAssessmentRepository = riskAssessmentRepository;
        this.transactionRepository = transactionRepository;
    }

    @GetMapping("/assessments")
    public ResponseEntity<List<RiskAssessment>> getAllAssessments() {

        return ResponseEntity.ok(
                riskAssessmentRepository.findAll()
        );
    }

    @GetMapping("/high")
    public ResponseEntity<List<RiskAssessment>> getHighRisk() {

        return ResponseEntity.ok(
                riskAssessmentRepository.findByRiskLevel(
                        RiskLevel.HIGH
                )
        );
    }

    @GetMapping("/medium")
    public ResponseEntity<List<RiskAssessment>> getMediumRisk() {

        return ResponseEntity.ok(
                riskAssessmentRepository.findByRiskLevel(
                        RiskLevel.MEDIUM
                )
        );
    }

    @GetMapping("/verification")
    public ResponseEntity<List<RiskAssessment>> getVerificationRequired() {

        return ResponseEntity.ok(
                riskAssessmentRepository
                        .findByRequiresVerificationTrue()
        );
    }

    @GetMapping("/transactions/high-risk")
    public ResponseEntity<List<Transaction>> getHighRiskTransactions() {

        return ResponseEntity.ok(
                transactionRepository
                        .findByRiskScoreGreaterThanEqual(70)
        );
    }
}