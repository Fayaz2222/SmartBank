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
        return deviceRepository.findByCustomerId(customerId);
    }

    public List<Device> getTrustedDevices(Long customerId) {
        return deviceRepository.findByCustomerIdAndTrusted(
                customerId,
                true
        );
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

    public Device trustDevice(Long deviceId) {
        Device device = getDevice(deviceId);

        device.setTrusted(true);
        device.setLastSeenAt(LocalDateTime.now());

        return deviceRepository.save(device);
    }

    public Device untrustDevice(Long deviceId) {
        Device device = getDevice(deviceId);

        device.setTrusted(false);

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