package com.fayaz.smartbank.controller;

import com.fayaz.smartbank.entity.FraudReport;
import com.fayaz.smartbank.entity.Role;
import com.fayaz.smartbank.entity.User;
import com.fayaz.smartbank.repository.FraudReportRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.Set;

/** Customers report suspected fraud; bank officers review all reports. */
@RestController
@RequestMapping("/api/fraud-reports")
@RequiredArgsConstructor
public class FraudReportController {

    private static final Set<String> CATEGORIES = Set.of(
            "UNAUTHORIZED_TRANSACTION", "PHISHING", "SCAM", "ACCOUNT_TAKEOVER", "LOST_DEVICE", "OTHER");

    private final FraudReportRepository repository;

    @PostMapping
    public ResponseEntity<FraudReport> create(@RequestBody Map<String, String> body, Authentication authentication) {
        User user = currentUser(authentication);
        String category = body.getOrDefault("category", "OTHER").trim().toUpperCase();
        if (!CATEGORIES.contains(category)) {
            throw new IllegalArgumentException("Unknown report category.");
        }
        String description = body.getOrDefault("description", "").trim();
        if (description.length() < 10 || description.length() > 2000) {
            throw new IllegalArgumentException("Please describe what happened (10-2000 characters).");
        }
        String reference = body.getOrDefault("transactionReference", "").trim();
        if (reference.length() > 60) {
            throw new IllegalArgumentException("Transaction reference is too long.");
        }
        FraudReport saved = repository.save(FraudReport.builder()
                .reporterUserId(user.getId())
                .category(category)
                .transactionReference(reference.isEmpty() ? null : reference)
                .description(description)
                .status("OPEN")
                .build());
        return ResponseEntity.ok(saved);
    }

    @GetMapping("/mine")
    public ResponseEntity<List<FraudReport>> mine(Authentication authentication) {
        return ResponseEntity.ok(repository.findByReporterUserIdOrderByCreatedAtDesc(currentUser(authentication).getId()));
    }

    @GetMapping("/all")
    public ResponseEntity<List<FraudReport>> all(Authentication authentication) {
        if (currentUser(authentication).getRole() != Role.BANK_OFFICER) {
            throw new AccessDeniedException("Officers only");
        }
        return ResponseEntity.ok(repository.findAllByOrderByCreatedAtDesc());
    }

    private User currentUser(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) {
            throw new AccessDeniedException("Authentication required");
        }
        return user;
    }
}
