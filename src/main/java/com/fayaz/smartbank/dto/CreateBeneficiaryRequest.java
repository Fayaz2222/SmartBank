package com.fayaz.smartbank.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateBeneficiaryRequest(

        @NotBlank(message = "Beneficiary name is required")
        @Size(max = 100, message = "Beneficiary name is too long")
        String beneficiaryName,

        @NotBlank(message = "Account number is required")
        @Size(max = 20, message = "Account number is too long")
        String accountNumber,

        @NotBlank(message = "Bank name is required")
        @Size(max = 100, message = "Bank name is too long")
        String bankName,

        @NotBlank(message = "IFSC code is required")
        @Pattern(
                regexp = "^[A-Za-z]{4}0[A-Za-z0-9]{6}$",
                message = "Invalid IFSC code"
        )
        String ifscCode
) {
}