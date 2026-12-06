package com.fayaz.smartbank.controller;

import com.fayaz.smartbank.entity.Customer;
import com.fayaz.smartbank.entity.KycStatus;
import com.fayaz.smartbank.entity.User;
import com.fayaz.smartbank.repository.CustomerRepository;
import com.fayaz.smartbank.service.CustomerService;
import com.fayaz.smartbank.service.ProfileValidator;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.LinkedHashMap;
import java.util.Map;

/** A customer viewing and editing their own details. */
@RestController
@RequestMapping("/api/customers/me/profile")
@RequiredArgsConstructor
public class CustomerProfileController {

    private final CustomerService customerService;
    private final CustomerRepository customerRepository;

    @GetMapping
    public ResponseEntity<Map<String, Object>> get(Authentication authentication) {
        return ResponseEntity.ok(view(current(authentication)));
    }

    @PutMapping
    public ResponseEntity<Map<String, Object>> update(@RequestBody Map<String, String> body, Authentication authentication) {
        Customer c = CustomerService.requireVerified(current(authentication));

        String phone = ProfileValidator.phone(body.get("phone"), "Phone number");
        if (!phone.equals(c.getPhone()) && customerRepository.existsByPhone(phone)) {
            throw new IllegalArgumentException("This phone number is already registered.");
        }

        // Once the bank has verified identity documents, name and date of birth can only change through support.
        boolean locked = c.getKycStatus() == KycStatus.VERIFIED;
        if (!locked) {
            if (body.get("fullName") != null) {
                c.setFullName(ProfileValidator.fullName(body.get("fullName")));
            }
            if (body.get("dateOfBirth") != null && !body.get("dateOfBirth").isBlank()) {
                try {
                    c.setDateOfBirth(ProfileValidator.dateOfBirth(LocalDate.parse(body.get("dateOfBirth").trim())));
                } catch (DateTimeParseException e) {
                    throw new IllegalArgumentException("Date of birth must be a valid date.");
                }
            }
        }

        String emergencyPhone = body.get("emergencyContactPhone");
        c.setPhone(phone);
        c.setPhoneConfirmed(true);
        c.setAddressLine(ProfileValidator.optional(body.get("addressLine"), 200, "Address"));
        c.setCity(ProfileValidator.optional(body.get("city"), 60, "City"));
        c.setState(ProfileValidator.optional(body.get("state"), 60, "State"));
        c.setPincode(ProfileValidator.pincode(body.get("pincode")));
        c.setOccupation(ProfileValidator.optional(body.get("occupation"), 100, "Occupation"));
        c.setEmergencyContactName(ProfileValidator.optional(body.get("emergencyContactName"), 100, "Emergency contact name"));
        c.setEmergencyContactPhone(emergencyPhone == null || emergencyPhone.isBlank()
                ? null : ProfileValidator.phone(emergencyPhone, "Emergency contact phone"));
        if ((c.getEmergencyContactName() == null) != (c.getEmergencyContactPhone() == null)) {
            throw new IllegalArgumentException("Enter both the emergency contact's name and phone, or leave both empty.");
        }

        return ResponseEntity.ok(view(customerRepository.save(c)));
    }

    private Map<String, Object> view(Customer c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("customerNumber", c.getCustomerNumber());
        m.put("fullName", c.getFullName());
        m.put("phone", c.getPhone());
        m.put("phoneConfirmed", Boolean.TRUE.equals(c.getPhoneConfirmed()));
        m.put("dateOfBirth", c.getDateOfBirth());
        m.put("kycStatus", c.getKycStatus() == null ? null : c.getKycStatus().name());
        m.put("identityLocked", c.getKycStatus() == KycStatus.VERIFIED);
        m.put("addressLine", c.getAddressLine());
        m.put("city", c.getCity());
        m.put("state", c.getState());
        m.put("pincode", c.getPincode());
        m.put("occupation", c.getOccupation());
        m.put("emergencyContactName", c.getEmergencyContactName());
        m.put("emergencyContactPhone", c.getEmergencyContactPhone());
        m.put("email", c.getUser() == null ? null : c.getUser().getEmail());
        m.put("username", c.getUser() == null ? null : c.getUser().getUsername());
        m.put("profileComplete", c.getAddressLine() != null && c.getCity() != null && c.getState() != null
                && c.getPincode() != null && c.getOccupation() != null && Boolean.TRUE.equals(c.getPhoneConfirmed()));
        return m;
    }

    private Customer current(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) {
            throw new AccessDeniedException("Authentication required");
        }
        return customerService.getCustomerByUserId(user.getId());
    }
}
