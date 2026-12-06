package com.fayaz.smartbank.dto;

import java.math.BigDecimal;

public record TransferResponse(

        String transactionReference,

        String status,

        int riskScore,

        String riskLevel,

        String riskReason,

        java.time.LocalDateTime releaseAfter,

        java.time.LocalDateTime holdUntil,
        String holdMode,
        String releasedVia,
        String deviceCredential,
        BigDecimal balance
) {
}