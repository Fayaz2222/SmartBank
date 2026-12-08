package com.fayaz.smartbank.controller;

import com.fayaz.smartbank.dto.BeneficiaryRequest;
import com.fayaz.smartbank.entity.Beneficiary;
import com.fayaz.smartbank.entity.User;
import com.fayaz.smartbank.service.BeneficiaryService;
import com.fayaz.smartbank.service.CustomerService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/beneficiaries")
@RequiredArgsConstructor
public class BeneficiaryController {
    private final BeneficiaryService beneficiaryService;
    private final CustomerService customerService;

    @GetMapping("/customer/{customerId}")
    public ResponseEntity<List<Beneficiary>> getCustomerBeneficiaries(@PathVariable Long customerId, Authentication authentication) {
        Long owner = currentCustomerId(authentication);
        assertOwner(customerId, owner);
        return ResponseEntity.ok(beneficiaryService.getCustomerBeneficiaries(customerId));
    }

    @GetMapping("/customer/{customerId}/active")
    public ResponseEntity<List<Beneficiary>> getActiveBeneficiaries(@PathVariable Long customerId, Authentication authentication) {
        Long owner = currentCustomerId(authentication);
        assertOwner(customerId, owner);
        return ResponseEntity.ok(beneficiaryService.getActiveBeneficiaries(customerId));
    }

    @PostMapping("/customer/{customerId}")
    public ResponseEntity<Beneficiary> add(@PathVariable Long customerId, @Valid @RequestBody BeneficiaryRequest request, Authentication authentication) {
        Long owner = currentCustomerId(authentication);
        assertOwner(customerId, owner);
        return ResponseEntity.ok(beneficiaryService.addBeneficiary(customerId, request));
    }

    @GetMapping("/{beneficiaryId}")
    public ResponseEntity<Beneficiary> get(@PathVariable Long beneficiaryId, Authentication authentication) {
        Beneficiary b = beneficiaryService.getBeneficiary(beneficiaryId);
        assertOwner(b.getCustomer().getId(), currentCustomerId(authentication));
        return ResponseEntity.ok(b);
    }

    @PutMapping("/{beneficiaryId}/block")
    public ResponseEntity<Beneficiary> block(@PathVariable Long beneficiaryId, Authentication authentication) {
        return ResponseEntity.ok(beneficiaryService.blockBeneficiary(beneficiaryId, currentCustomerId(authentication)));
    }

    @PutMapping("/{beneficiaryId}/activate")
    public ResponseEntity<Beneficiary> activate(@PathVariable Long beneficiaryId, Authentication authentication) {
        return ResponseEntity.ok(beneficiaryService.activateBeneficiary(beneficiaryId, currentCustomerId(authentication)));
    }

    private Long currentCustomerId(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) {
            throw new org.springframework.security.access.AccessDeniedException("Authentication required");
        }
        return CustomerService.requireVerified(customerService.getCustomerByUserId(user.getId())).getId();
    }

    private void assertOwner(Long requested, Long actual) {
        if (!requested.equals(actual)) {
            throw new org.springframework.security.access.AccessDeniedException("You are not authorized to access this customer data");
        }
    }
}
