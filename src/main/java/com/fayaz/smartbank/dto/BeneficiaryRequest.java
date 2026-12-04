package com.fayaz.smartbank.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record BeneficiaryRequest(

        @NotBlank(message = "Beneficiary name is required")
        @Size(max = 100, message = "Beneficiary name cannot exceed 100 characters")
        String beneficiaryName,

        @NotBlank(message = "Account number is required")
        @Size(min = 8, max = 20, message = "Account number must be between 8 and 20 characters")
        String accountNumber,

        @NotBlank(message = "Bank name is required")
        @Size(max = 100, message = "Bank name cannot exceed 100 characters")
        String bankName,

        @NotBlank(message = "IFSC code is required")
        @Pattern(
                regexp = "^[A-Z]{4}0[A-Z0-9]{6}$",
                message = "Invalid IFSC code"
        )
        String ifscCode
) {
}