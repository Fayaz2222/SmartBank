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
        return calculateRisk(newDevice, newBeneficiary, highAmount, frequentTransactions, accountActive, false, false);
    }

    /**
     * Extended scoring. unusualAmount: far above this customer's normal transfer size.
     * lateNightLargeTransfer: a sizeable transfer between 00:00 and 05:00 India time.
     */
    public RiskResult calculateRisk(
            boolean newDevice,
            boolean newBeneficiary,
            boolean highAmount,
            boolean frequentTransactions,
            boolean accountActive,
            boolean unusualAmount,
            boolean lateNightLargeTransfer) {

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

        // Unusual for this customer
        if (unusualAmount) {
            score += 15;
            reasons.append("Amount far above your usual transfers; ");
        }

        // Late-night large transfer
        if (lateNightLargeTransfer) {
            score += 10;
            reasons.append("Large transfer late at night; ");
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