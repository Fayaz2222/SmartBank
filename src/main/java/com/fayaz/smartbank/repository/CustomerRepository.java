package com.fayaz.smartbank.repository;

import com.fayaz.smartbank.entity.Customer;
import com.fayaz.smartbank.entity.CustomerStatus;
import com.fayaz.smartbank.entity.KycStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CustomerRepository
        extends JpaRepository<Customer, Long> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select c from Customer c where c.id = :id")
    Optional<Customer> findByIdForUpdate(@org.springframework.data.repository.query.Param("id") Long id);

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