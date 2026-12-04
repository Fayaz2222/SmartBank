package com.fayaz.smartbank.dto;

import java.math.BigDecimal;

public record TransferResponse(

        String transactionReference,

        String status,

        int riskScore,

        String riskLevel,

        String riskReason,

        BigDecimal balance
) {
}