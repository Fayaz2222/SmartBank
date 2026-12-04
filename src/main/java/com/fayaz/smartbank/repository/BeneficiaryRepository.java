package com.fayaz.smartbank.repository;

import com.fayaz.smartbank.entity.Beneficiary;
import com.fayaz.smartbank.entity.BeneficiaryStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BeneficiaryRepository extends JpaRepository<Beneficiary, Long> {

    List<Beneficiary> findByCustomerId(Long customerId);

    List<Beneficiary> findByCustomerIdAndStatus(
        Long customerId,
        BeneficiaryStatus status
    );

    Optional<Beneficiary> findByCustomerIdAndAccountNumber(
        Long customerId,
        String accountNumber
    );

    boolean existsByCustomerIdAndAccountNumber(
        Long customerId,
        String accountNumber
    );
}