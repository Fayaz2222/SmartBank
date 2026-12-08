package com.fayaz.smartbank.service;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ProfileValidatorTest {

    @Test
    void acceptsIndianMobileNumbersInCommonFormats() {
        assertEquals("9876543210", ProfileValidator.phone("9876543210", "Phone"));
        assertEquals("9876543210", ProfileValidator.phone("+91 98765-43210", "Phone"));
    }

    @Test
    void rejectsBadPhoneNumbers() {
        assertThrows(IllegalArgumentException.class, () -> ProfileValidator.phone("1234567890", "Phone"));
        assertThrows(IllegalArgumentException.class, () -> ProfileValidator.phone("98765", "Phone"));
        assertThrows(IllegalArgumentException.class, () -> ProfileValidator.phone(null, "Phone"));
        assertThrows(IllegalArgumentException.class, () -> ProfileValidator.phone("98765abcde", "Phone"));
    }

    @Test
    void validatesNames() {
        assertEquals("Aarav Mehta", ProfileValidator.fullName("  Aarav   Mehta "));
        assertEquals("D'Souza Anne-Marie", ProfileValidator.fullName("D'Souza Anne-Marie"));
        assertThrows(IllegalArgumentException.class, () -> ProfileValidator.fullName("A"));
        assertThrows(IllegalArgumentException.class, () -> ProfileValidator.fullName("R2D2 <script>"));
    }

    @Test
    void requiresAdultsWithSaneBirthDates() {
        ProfileValidator.dateOfBirth(LocalDate.now().minusYears(30));
        assertThrows(IllegalArgumentException.class, () -> ProfileValidator.dateOfBirth(LocalDate.now().minusYears(17)));
        assertThrows(IllegalArgumentException.class, () -> ProfileValidator.dateOfBirth(LocalDate.now().minusYears(150)));
        assertThrows(IllegalArgumentException.class, () -> ProfileValidator.dateOfBirth(null));
    }

    @Test
    void optionalFieldsAndPincode() {
        assertNull(ProfileValidator.optional("   ", 10, "City"));
        assertEquals("Pune", ProfileValidator.optional(" Pune ", 10, "City"));
        assertThrows(IllegalArgumentException.class, () -> ProfileValidator.optional("x".repeat(11), 10, "City"));
        assertNull(ProfileValidator.pincode(""));
        assertEquals("411001", ProfileValidator.pincode("411001"));
        assertThrows(IllegalArgumentException.class, () -> ProfileValidator.pincode("0123"));
    }
}
