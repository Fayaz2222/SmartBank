package com.fayaz.smartbank.service;

import java.time.LocalDate;
import java.util.regex.Pattern;

/** Input rules for customer details. Pure functions so they are easy to test. */
public final class ProfileValidator {

    private static final Pattern PHONE = Pattern.compile("^[6-9]\\d{9}$");
    private static final Pattern PINCODE = Pattern.compile("^[1-9]\\d{5}$");
    private static final Pattern NAME = Pattern.compile("^\\p{L}[\\p{L} .'-]{1,99}$");

    private ProfileValidator() {
    }

    public static String phone(String value, String label) {
        String v = value == null ? "" : value.replaceAll("[\\s-]", "");
        if (v.startsWith("+91")) {
            v = v.substring(3);
        }
        if (!PHONE.matcher(v).matches()) {
            throw new IllegalArgumentException(label + " must be a valid 10-digit Indian mobile number.");
        }
        return v;
    }

    public static String fullName(String value) {
        String v = value == null ? "" : value.trim().replaceAll("\\s+", " ");
        if (!NAME.matcher(v).matches()) {
            throw new IllegalArgumentException("Enter your full name (letters only, 2-100 characters).");
        }
        return v;
    }

    public static LocalDate dateOfBirth(LocalDate dob) {
        if (dob == null) {
            throw new IllegalArgumentException("Date of birth is required.");
        }
        LocalDate today = LocalDate.now();
        if (dob.isAfter(today.minusYears(18))) {
            throw new IllegalArgumentException("You must be at least 18 years old.");
        }
        if (dob.isBefore(today.minusYears(120))) {
            throw new IllegalArgumentException("Please enter a valid date of birth.");
        }
        return dob;
    }

    /** Optional text: blank becomes null; too long is rejected. */
    public static String optional(String value, int max, String label) {
        if (value == null || value.trim().isEmpty()) {
            return null;
        }
        String v = value.trim().replaceAll("\\s+", " ");
        if (v.length() > max) {
            throw new IllegalArgumentException(label + " is too long (max " + max + " characters).");
        }
        return v;
    }

    public static String pincode(String value) {
        if (value == null || value.trim().isEmpty()) {
            return null;
        }
        String v = value.trim();
        if (!PINCODE.matcher(v).matches()) {
            throw new IllegalArgumentException("PIN code must be 6 digits.");
        }
        return v;
    }
}
