package com.fayaz.smartbank.service;

import com.fayaz.smartbank.entity.Device;
import com.fayaz.smartbank.repository.DeviceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class DeviceService {

    private final DeviceRepository deviceRepository;

    public DeviceService(DeviceRepository deviceRepository) {
        this.deviceRepository = deviceRepository;
    }

    public List<Device> getCustomerDevices(Long customerId) {
        var list=deviceRepository.findByCustomerId(customerId);
        // Legacy trust flags were client-granted, never acceptable for release.
        list.forEach(d->{if(d.isTrusted() && d.getReleaseCredentialHash()==null)d.setTrusted(false);});
        return list;
    }

    public List<Device> getTrustedDevices(Long customerId) {
        return deviceRepository.findByCustomerIdAndTrusted(customerId,true).stream().filter(d->d.getReleaseCredentialHash()!=null).toList();
    }

    public Device getDevice(Long deviceId) {
        return deviceRepository.findById(deviceId)
                .orElseThrow(() ->
                        new RuntimeException("Device not found"));
    }

    public Device getDeviceByIdentifier(
            Long customerId,
            String deviceIdentifier) {

        return deviceRepository
                .findByCustomerIdAndDeviceIdentifier(
                        customerId,
                        deviceIdentifier
                )
                .orElseThrow(() ->
                        new RuntimeException("Device not found"));
    }

    public Device trustedReleaseDevice(Long customerId) {
        var attrs = org.springframework.web.context.request.RequestContextHolder.getRequestAttributes();
        String token = attrs instanceof org.springframework.web.context.request.ServletRequestAttributes a ? a.getRequest().getHeader("X-SmartBank-Device") : null;
        if (token == null || !token.matches("[A-Za-z0-9_-]{43}")) return null;
        return deviceRepository.findByCustomerIdAndReleaseCredentialHashAndTrustedTrue(customerId, HoldSecrets.hash(token)).orElse(null);
    }

    public String grantReleaseTrust(com.fayaz.smartbank.entity.Customer customer) {
        String token = HoldSecrets.randomToken();
        deviceRepository.save(Device.builder().customer(customer).deviceIdentifier(java.util.UUID.randomUUID().toString())
            .deviceName("Verified browser").trusted(true).releaseCredentialHash(HoldSecrets.hash(token)).lastSeenAt(LocalDateTime.now()).build());
        return token;
    }

    public Device trustDevice(Long deviceId) {
        Device device = getDevice(deviceId);

        throw new org.springframework.security.access.AccessDeniedException("Trust requires successful transfer OTP verification");
    }

    public Device untrustDevice(Long deviceId) {
        Device device = getDevice(deviceId);

        device.setTrusted(false);
        device.setReleaseCredentialHash(null);

        return deviceRepository.save(device);
    }

    public Device updateLastSeen(
            Long deviceId,
            String ipAddress) {

        Device device = getDevice(deviceId);

        device.setLastIpAddress(ipAddress);
        device.setLastSeenAt(LocalDateTime.now());

        return deviceRepository.save(device);
    }
}