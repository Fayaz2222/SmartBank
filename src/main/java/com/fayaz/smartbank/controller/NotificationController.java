package com.fayaz.smartbank.controller;
import com.fayaz.smartbank.entity.*;
import com.fayaz.smartbank.repository.CustomerNotificationRepository;
import com.fayaz.smartbank.service.CustomerService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import org.springframework.security.core.Authentication;
import org.springframework.security.access.AccessDeniedException;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {
    private final CustomerNotificationRepository notifications;
    private final CustomerService customers;
    private Long customerId(Authentication a) {
        if (a == null || !(a.getPrincipal() instanceof User u) || u.getRole() != Role.CUSTOMER)
            throw new AccessDeniedException("Customer access required");
        return customers.getCustomerByUserId(u.getId()).getId();
    }
    public record Notice(Long id, String reference, String title, String message, LocalDateTime createdAt, LocalDateTime readAt) {}
    @GetMapping
    public List<Notice> list(Authentication a) {
        return notifications.findTop100ByCustomerIdOrderByCreatedAtDesc(customerId(a)).stream()
            .map(n -> new Notice(n.getId(), n.getReference(), n.getTitle(), n.getMessage(), n.getCreatedAt(), n.getReadAt())).toList();
    }
    @PostMapping("/{id}/read")
    public void read(@PathVariable Long id, Authentication a) {
        if (notifications.markRead(id, customerId(a), LocalDateTime.now()) == 0) throw new IllegalArgumentException("Notification not found");
    }
}
