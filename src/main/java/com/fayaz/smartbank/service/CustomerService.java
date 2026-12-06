package com.fayaz.smartbank.service;

import com.fayaz.smartbank.entity.Customer;
import com.fayaz.smartbank.entity.CustomerStatus;
import com.fayaz.smartbank.entity.KycStatus;
import com.fayaz.smartbank.entity.UserStatus;
import com.fayaz.smartbank.repository.CustomerRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class CustomerService {

    private final CustomerRepository customerRepository;

    public CustomerService(CustomerRepository customerRepository) {
        this.customerRepository = customerRepository;
    }

    public Customer getCustomer(Long customerId) {
        return customerRepository.findById(customerId)
                .orElseThrow(() ->
                        new RuntimeException("Customer not found"));
    }

    public Customer getCustomerByNumber(String customerNumber) {
        return customerRepository.findByCustomerNumber(customerNumber)
                .orElseThrow(() ->
                        new RuntimeException("Customer not found"));
    }

    public Customer getCustomerByUserId(Long userId) {
        return customerRepository.findByUserId(userId)
                .orElseThrow(() ->
                        new RuntimeException("Customer not found"));
    }

    public List<Customer> getAllCustomers() {
        return customerRepository.findAll();
    }

    public long countCustomers() {
        return customerRepository.count();
    }

    public long countByStatus(CustomerStatus status) {
        return customerRepository.countByStatus(status);
    }

    public long countByKycStatus(KycStatus status) {
        return customerRepository.countByKycStatus(status);
    }

    public static Customer requireVerified(Customer customer) {
        if (customer == null || customer.getKycStatus() != KycStatus.VERIFIED
                || customer.getStatus() != CustomerStatus.ACTIVE) {
            throw new org.springframework.security.access.AccessDeniedException("KYC approval is required for banking.");
        }
        return customer;
    }

    public Customer requireVerified(Long customerId) {
        return requireVerified(getCustomer(customerId));
    }

    public Customer blockCustomer(Long customerId) {
        Customer customer = customerRepository.findByIdForUpdate(customerId).orElseThrow(() -> new IllegalArgumentException("Customer not found"));

        customer.setStatus(CustomerStatus.BLOCKED);

        if (customer.getUser() != null) {
            customer.getUser().setStatus(UserStatus.LOCKED);
        }

        return customerRepository.save(customer);
    }

    public Customer activateCustomer(Long customerId) {
        Customer customer = customerRepository.findByIdForUpdate(customerId).orElseThrow(() -> new IllegalArgumentException("Customer not found"));

        if (customer.getStatus() == CustomerStatus.CLOSED) {
            throw new RuntimeException(
                    "Closed customer cannot be activated"
            );
        }

        customer.setStatus(customer.getKycStatus() == KycStatus.VERIFIED ? CustomerStatus.ACTIVE : CustomerStatus.PENDING_KYC);

        if (customer.getUser() != null) {
            customer.getUser().setStatus(UserStatus.ACTIVE);
        }

        return customerRepository.save(customer);
    }

    public Customer closeCustomer(Long customerId) {
        Customer customer = customerRepository.findByIdForUpdate(customerId).orElseThrow(() -> new IllegalArgumentException("Customer not found"));

        customer.setStatus(CustomerStatus.CLOSED);

        if (customer.getUser() != null) {
            customer.getUser().setStatus(UserStatus.LOCKED);
        }

        return customerRepository.save(customer);
    }

}
