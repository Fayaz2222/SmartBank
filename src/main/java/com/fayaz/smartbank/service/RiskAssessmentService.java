package com.fayaz.smartbank.service;

import com.fayaz.smartbank.entity.RiskLevel;
import org.springframework.stereotype.Service;

@Service
public class RiskAssessmentService {

    public RiskResult calculateRisk(
            boolean newDevice,
            boolean newBeneficiary,
            boolean highAmount,
            boolean frequentTransactions,
            boolean accountActive) {

        int score = 0;
        StringBuilder reasons = new StringBuilder();

        // Account status
        if (!accountActive) {
            return new RiskResult(
                    100,
                    RiskLevel.HIGH,
                    "Account is not active",
                    false
            );
        }

        // New device
        if (newDevice) {
            score += 25;
            reasons.append("New device detected; ");
        }

        // New beneficiary
        if (newBeneficiary) {
            score += 20;
            reasons.append("New beneficiary; ");
        }

        // High amount
        if (highAmount) {
            score += 25;
            reasons.append("High transaction amount; ");
        }

        // Frequent transactions
        if (frequentTransactions) {
            score += 20;
            reasons.append("Multiple recent transactions; ");
        }

        RiskLevel riskLevel;
        boolean requiresVerification;

        if (score >= 70) {
            riskLevel = RiskLevel.HIGH;
            requiresVerification = false;
        } else if (score >= 40) {
            riskLevel = RiskLevel.MEDIUM;
            requiresVerification = true;
        } else {
            riskLevel = RiskLevel.LOW;
            requiresVerification = false;
        }

        String finalReasons = reasons.length() == 0
                ? "No significant risk factors detected"
                : reasons.toString();

        return new RiskResult(
                score,
                riskLevel,
                finalReasons,
                requiresVerification
        );
    }

    public record RiskResult(
            int score,
            RiskLevel riskLevel,
            String reasons,
            boolean requiresVerification
    ) {
    }
}