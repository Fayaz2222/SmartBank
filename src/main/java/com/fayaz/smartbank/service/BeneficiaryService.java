package com.fayaz.smartbank.service;

import com.fayaz.smartbank.dto.BeneficiaryRequest;
import com.fayaz.smartbank.entity.Beneficiary;
import com.fayaz.smartbank.entity.BeneficiaryStatus;
import com.fayaz.smartbank.entity.Customer;
import com.fayaz.smartbank.repository.BeneficiaryRepository;
import com.fayaz.smartbank.repository.CustomerRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class BeneficiaryService {

    private final BeneficiaryRepository beneficiaryRepository;
    private final CustomerRepository customerRepository;

    public BeneficiaryService(
            BeneficiaryRepository beneficiaryRepository,
            CustomerRepository customerRepository) {

        this.beneficiaryRepository = beneficiaryRepository;
        this.customerRepository = customerRepository;
    }

    private Customer verified(Long id) { return CustomerService.requireVerified(customerRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Customer not found"))); }

    // =========================================================
    // GET ALL BENEFICIARIES
    // =========================================================

    public List<Beneficiary> getCustomerBeneficiaries(Long customerId) {

        verified(customerId);
        return beneficiaryRepository.findByCustomerId(customerId);
    }

    // =========================================================
    // GET ACTIVE BENEFICIARIES
    // =========================================================

    public List<Beneficiary> getActiveBeneficiaries(Long customerId) {

        verified(customerId);
        return beneficiaryRepository.findByCustomerIdAndStatus(
                customerId,
                BeneficiaryStatus.ACTIVE
        );
    }

    // =========================================================
    // GET ONE BENEFICIARY
    // =========================================================

    public Beneficiary getBeneficiary(Long beneficiaryId) {

        return beneficiaryRepository.findById(beneficiaryId)
                .orElseThrow(() ->
                        new RuntimeException("Beneficiary not found")
                );
    }

    // =========================================================
    // GET BY ACCOUNT NUMBER
    // =========================================================

    public Beneficiary getBeneficiaryByAccountNumber(
            Long customerId,
            String accountNumber) {

        verified(customerId);
        return beneficiaryRepository
                .findByCustomerIdAndAccountNumber(
                        customerId,
                        accountNumber
                )
                .orElseThrow(() ->
                        new RuntimeException("Beneficiary not found")
                );
    }

    // =========================================================
    // ADD BENEFICIARY
    // =========================================================

    public Beneficiary addBeneficiary(
            Long customerId,
            BeneficiaryRequest request) {

        // ---------------------------------------------
        // Find customer
        // ---------------------------------------------

        Customer customer = verified(customerId);

        // ---------------------------------------------
        // Check duplicate account number
        // ---------------------------------------------

        boolean exists =
                beneficiaryRepository
                        .existsByCustomerIdAndAccountNumber(
                                customerId,
                                request.accountNumber()
                        );

        if (exists) {

            throw new IllegalArgumentException(
                    "A beneficiary with this account number already exists"
            );
        }

        // ---------------------------------------------
        // Normalize IFSC
        // ---------------------------------------------

        String ifsc =
                request.ifscCode()
                        .trim()
                        .toUpperCase();

        // ---------------------------------------------
        // Create beneficiary
        // ---------------------------------------------

        Beneficiary beneficiary =
                Beneficiary.builder()
                        .customer(customer)
                        .beneficiaryName(
                                request.beneficiaryName().trim()
                        )
                        .accountNumber(
                                request.accountNumber().trim()
                        )
                        .bankName(
                                request.bankName().trim()
                        )
                        .ifscCode(ifsc)
                        .status(BeneficiaryStatus.ACTIVE)
                        .build();

        return beneficiaryRepository.save(
                beneficiary
        );
    }

    // =========================================================
    // BLOCK BENEFICIARY
    // =========================================================

    public Beneficiary blockBeneficiary(Long beneficiaryId, Long customerId) {
        Beneficiary beneficiary = getOwnedBeneficiary(beneficiaryId, customerId);

        beneficiary.setStatus(
                BeneficiaryStatus.BLOCKED
        );

        return beneficiaryRepository.save(
                beneficiary
        );
    }

    private Beneficiary getOwnedBeneficiary(Long beneficiaryId, Long customerId) {
        verified(customerId);
        Beneficiary beneficiary = getBeneficiary(beneficiaryId);
        if (beneficiary.getCustomer() == null || !beneficiary.getCustomer().getId().equals(customerId)) {
            throw new org.springframework.security.access.AccessDeniedException("You are not authorized to manage this beneficiary");
        }
        return beneficiary;
    }

    // =========================================================
    // ACTIVATE BENEFICIARY
    // =========================================================

    public Beneficiary activateBeneficiary(Long beneficiaryId, Long customerId) {
        Beneficiary beneficiary = getOwnedBeneficiary(beneficiaryId, customerId);

        beneficiary.setStatus(
                BeneficiaryStatus.ACTIVE
        );

        return beneficiaryRepository.save(
                beneficiary
        );
    }
}