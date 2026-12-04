package com.fayaz.smartbank.repository;

import com.fayaz.smartbank.entity.Customer;
import com.fayaz.smartbank.entity.CustomerStatus;
import com.fayaz.smartbank.entity.KycStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CustomerRepository
        extends JpaRepository<Customer, Long> {

    Optional<Customer> findByCustomerNumber(
            String customerNumber
    );

    Optional<Customer> findByUserId(
            Long userId
    );

    boolean existsByCustomerNumber(
            String customerNumber
    );

    boolean existsByPhone(
            String phone
    );

    List<Customer>
    findAllByOrderByCreatedAtDesc();

    long countByStatus(
            CustomerStatus status
    );

    long countByKycStatus(
            KycStatus status
    );
}