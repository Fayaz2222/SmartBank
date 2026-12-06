package com.fayaz.smartbank.repository;

import com.fayaz.smartbank.entity.Device;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DeviceRepository extends JpaRepository<Device, Long> {
    java.util.Optional<Device> findByCustomerIdAndReleaseCredentialHashAndTrustedTrue(Long customerId, String hash);

    List<Device> findByCustomerId(Long customerId);

    List<Device> findByCustomerIdAndTrusted(
        Long customerId,
        boolean trusted
    );

    Optional<Device> findByCustomerIdAndDeviceIdentifier(
        Long customerId,
        String deviceIdentifier
    );

    boolean existsByCustomerIdAndDeviceIdentifier(
        Long customerId,
        String deviceIdentifier
    );
}