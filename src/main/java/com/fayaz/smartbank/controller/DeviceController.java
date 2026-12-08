package com.fayaz.smartbank.controller;

import com.fayaz.smartbank.entity.Device;
import com.fayaz.smartbank.entity.User;
import com.fayaz.smartbank.service.CustomerService;
import com.fayaz.smartbank.service.DeviceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/devices")
@RequiredArgsConstructor
public class DeviceController {
    private final DeviceService deviceService;
    private final CustomerService customerService;

    @GetMapping("/customer/{customerId}")
    public ResponseEntity<List<Device>> getCustomerDevices(@PathVariable Long customerId, Authentication authentication) {
        assertOwnerOrOfficer(customerId, authentication);
        return ResponseEntity.ok(deviceService.getCustomerDevices(customerId));
    }
    @GetMapping("/customer/{customerId}/trusted")
    public ResponseEntity<List<Device>> getTrustedDevices(@PathVariable Long customerId, Authentication authentication) {
        assertOwnerOrOfficer(customerId, authentication);
        return ResponseEntity.ok(deviceService.getTrustedDevices(customerId));
    }
    @GetMapping("/{deviceId}")
    public ResponseEntity<Device> getDevice(@PathVariable Long deviceId, Authentication authentication) {
        Device d = deviceService.getDevice(deviceId);
        assertOwnerOrOfficer(d.getCustomer().getId(), authentication);
        return ResponseEntity.ok(d);
    }
    @GetMapping("/customer/{customerId}/identifier/{deviceIdentifier}")
    public ResponseEntity<Device> getDeviceByIdentifier(@PathVariable Long customerId, @PathVariable String deviceIdentifier, Authentication authentication) {
        assertOwnerOrOfficer(customerId, authentication);
        return ResponseEntity.ok(deviceService.getDeviceByIdentifier(customerId, deviceIdentifier));
    }
    @PutMapping("/{deviceId}/trust")
    public ResponseEntity<Device> trustDevice(@PathVariable Long deviceId, Authentication authentication) {
        Device d = deviceService.getDevice(deviceId);
        assertOwnerOrOfficer(d.getCustomer().getId(), authentication);
        return ResponseEntity.ok(deviceService.trustDevice(deviceId));
    }
    @PutMapping("/{deviceId}/untrust")
    public ResponseEntity<Device> untrustDevice(@PathVariable Long deviceId, Authentication authentication) {
        Device d = deviceService.getDevice(deviceId);
        assertOwnerOrOfficer(d.getCustomer().getId(), authentication);
        return ResponseEntity.ok(deviceService.untrustDevice(deviceId));
    }
    @PutMapping("/{deviceId}/last-seen")
    public ResponseEntity<Device> updateLastSeen(@PathVariable Long deviceId, @RequestParam(required = false) String ipAddress, Authentication authentication) {
        Device d = deviceService.getDevice(deviceId);
        assertOwnerOrOfficer(d.getCustomer().getId(), authentication);
        return ResponseEntity.ok(deviceService.updateLastSeen(deviceId, ipAddress));
    }
    private void assertOwnerOrOfficer(Long customerId, Authentication authentication) {
        if (authentication != null && authentication.getAuthorities().stream().anyMatch(a -> "ROLE_BANK_OFFICER".equals(a.getAuthority()))) return;
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) throw new org.springframework.security.access.AccessDeniedException("Authentication required");
        Long actual = customerService.getCustomerByUserId(user.getId()).getId();
        if (!actual.equals(customerId)) throw new org.springframework.security.access.AccessDeniedException("You are not authorized to access this device");
    }
}
