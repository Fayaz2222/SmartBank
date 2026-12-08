package com.fayaz.smartbank.controller;

import com.fayaz.smartbank.dto.CustomerResponse;
import com.fayaz.smartbank.entity.Customer;
import com.fayaz.smartbank.entity.User;
import com.fayaz.smartbank.service.CustomerService;

import lombok.RequiredArgsConstructor;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/customers")
@RequiredArgsConstructor
public class CustomerController {

    private final CustomerService customerService;

    // =========================================================
    // GET CURRENT LOGGED-IN CUSTOMER
    // =========================================================

    @GetMapping("/me")
    public ResponseEntity<CustomerResponse> getMyCustomer(
            Authentication authentication) {

        if (authentication == null ||
                authentication.getPrincipal() == null) {

            return ResponseEntity.status(401).build();
        }

        Object principal = authentication.getPrincipal();

        if (!(principal instanceof User user)) {
            return ResponseEntity.status(401).build();
        }

        Customer customer =
                customerService.getCustomerByUserId(user.getId());

        return ResponseEntity.ok(toResponse(customer));
    }

    // =========================================================
    // GET CUSTOMER BY ID
    // BANK OFFICER ONLY
    // =========================================================

    @GetMapping("/{customerId}")
    public ResponseEntity<CustomerResponse> getCustomer(
            @PathVariable Long customerId) {

        Customer customer =
                customerService.getCustomer(customerId);

        return ResponseEntity.ok(toResponse(customer));
    }

    // =========================================================
    // GET CUSTOMER BY CUSTOMER NUMBER
    // BANK OFFICER ONLY
    // =========================================================

    @GetMapping("/number/{customerNumber}")
    public ResponseEntity<CustomerResponse> getCustomerByNumber(
            @PathVariable String customerNumber) {

        Customer customer =
                customerService.getCustomerByNumber(customerNumber);

        return ResponseEntity.ok(toResponse(customer));
    }

    // =========================================================
    // GET CUSTOMER BY USER ID
    // BANK OFFICER ONLY
    // =========================================================

    @GetMapping("/user/{userId}")
    public ResponseEntity<CustomerResponse> getCustomerByUserId(
            @PathVariable Long userId) {

        Customer customer =
                customerService.getCustomerByUserId(userId);

        return ResponseEntity.ok(toResponse(customer));
    }

    // =========================================================
    // BLOCK CUSTOMER
    // BANK OFFICER ONLY
    // =========================================================

    @PutMapping("/{customerId}/block")
    public ResponseEntity<CustomerResponse> blockCustomer(
            @PathVariable Long customerId) {

        Customer customer =
                customerService.blockCustomer(customerId);

        return ResponseEntity.ok(toResponse(customer));
    }

    // =========================================================
    // ACTIVATE CUSTOMER
    // BANK OFFICER ONLY
    // =========================================================

    @PutMapping("/{customerId}/activate")
    public ResponseEntity<CustomerResponse> activateCustomer(
            @PathVariable Long customerId) {

        Customer customer =
                customerService.activateCustomer(customerId);

        return ResponseEntity.ok(toResponse(customer));
    }

    // =========================================================
    // CLOSE CUSTOMER
    // BANK OFFICER ONLY
    // =========================================================

    @PutMapping("/{customerId}/close")
    public ResponseEntity<CustomerResponse> closeCustomer(
            @PathVariable Long customerId) {

        Customer customer =
                customerService.closeCustomer(customerId);

        return ResponseEntity.ok(toResponse(customer));
    }

    // =========================================================
    // ENTITY -> RESPONSE DTO
    // =========================================================

    private CustomerResponse toResponse(Customer customer) {

        return new CustomerResponse(
                customer.getId(),
                customer.getCustomerNumber(),
                customer.getFullName(),
                customer.getPhone(),
                customer.getDateOfBirth(),
                customer.getKycStatus() != null
                        ? customer.getKycStatus().name()
                        : null,
                customer.getStatus(),
                customer.getUser() != null ? customer.getUser().getUsername() : null,
                customer.getUser() != null ? customer.getUser().getEmail() : null,
                customer.getCreatedAt(),
                customer.getUpdatedAt()
        );
    }
}