package com.fayaz.smartbank.dto;

import com.fayaz.smartbank.entity.CustomerStatus;
import java.time.LocalDate;
import java.time.LocalDateTime;

public record CustomerResponse(
        Long id,
        String customerNumber,
        String fullName,
        String phone,
        LocalDate dateOfBirth,
        String kycStatus,
        CustomerStatus status,
        String username,
        String email,
        LocalDateTime createdAt,
        LocalDateTime updatedAt
) {}
