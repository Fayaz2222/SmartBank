package com.fayaz.smartbank.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;

public record TransferRequest(

        @NotNull
        Long sourceAccountId,

        @NotNull
        Long beneficiaryId,

        @NotNull
        @DecimalMin(value = "1.00")
        BigDecimal amount,

        String description,

        @NotBlank
        String deviceIdentifier
) {
}