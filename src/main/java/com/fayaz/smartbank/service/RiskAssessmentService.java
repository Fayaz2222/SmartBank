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

        return calculateRisk(newDevice, newBeneficiary, highAmount, frequentTransactions, accountActive,
                unusualAmount, lateNightLargeTransfer, false);
    }

    public RiskResult calculateRisk(boolean newDevice, boolean newBeneficiary, boolean highAmount,
            boolean frequentTransactions, boolean accountActive, boolean unusualAmount,
            boolean lateNightLargeTransfer, boolean scamPattern) {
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

        if (scamPattern) {
            score += newBeneficiary ? 40 : 25;
            reasons.append("Possible scam language detected; ");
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
            requiresVerification = scamPattern;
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

    public static boolean hasScamPattern(String description) {
        return description != null && java.util.regex.Pattern.compile(
                "\\b(urgent|kyc\\s+update|refund|lottery|job\\s+fee)\\b",
                java.util.regex.Pattern.CASE_INSENSITIVE).matcher(description).find();
    }

    public record RiskResult(
            int score,
            RiskLevel riskLevel,
            String reasons,
            boolean requiresVerification
    ) {
    }
}