package com.fayaz.smartbank.controller;

import com.fayaz.smartbank.service.AssistantService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/assistant")
@RequiredArgsConstructor
public class AssistantController {

    private final AssistantService assistant;
    private final com.fayaz.smartbank.service.TransactionService transactions;

    @GetMapping("/held-transfer/{reference}")
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public Map<String, Object> explainHeld(@PathVariable String reference, org.springframework.security.core.Authentication auth) {
        var tx = transactions.getByReference(reference);
        if (auth == null || !(auth.getPrincipal() instanceof com.fayaz.smartbank.entity.User user)
                || user.getRole() != com.fayaz.smartbank.entity.Role.CUSTOMER
                || !tx.getSourceAccount().getCustomer().getUser().getId().equals(user.getId()))
            throw new org.springframework.security.access.AccessDeniedException("Not your transfer");
        return Map.of("reply", assistant.explainHeld(tx.getRiskCodes(), tx.getStatus()));
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> status() {
        return ResponseEntity.ok(Map.of("available", assistant.isConfigured()));
    }

    @PostMapping("/chat")
    public ResponseEntity<Map<String, Object>> chat(@RequestBody Map<String, String> body) {
        String q = body.getOrDefault("message", "").trim();
        if (q.isEmpty() || q.length() > 800) {
            throw new IllegalArgumentException("Message must be 1-800 characters.");
        }
        return ResponseEntity.ok(Map.of("reply", assistant.ask(q)));
    }
}
