package com.fayaz.smartbank.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

/**
 * Banking-safety assistant backed by Google Gemini (REST). No account data is
 * ever sent to the model - only the user's question. Disabled until
 * SMARTBANK_GEMINI_API_KEY is set; it never fabricates an answer.
 */
@Service
public class AssistantService {

    private static final String SYSTEM_PROMPT =
            "You are SmartBank's safety assistant. Give short, general guidance about banking safety, "
            + "recognising scams and phishing, and what to do after suspected fraud. You cannot see the "
            + "user's account or transactions and must not claim to. Never ask for passwords, OTPs, PINs "
            + "or card numbers. For urgent cases tell the user to use the Report Fraud form and contact "
            + "their bank. Decline unrelated requests politely.";

    @Value("${smartbank.gemini.api-key:}")
    private String apiKey;

    @Value("${smartbank.gemini.model:gemini-2.0-flash}")
    private String model;

    private final RestClient client = RestClient.create("https://generativelanguage.googleapis.com");

    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    @SuppressWarnings("unchecked")
    public String ask(String question) {
        if (!isConfigured()) {
            throw new IllegalStateException("The AI assistant is not available yet.");
        }
        Map<String, Object> body = Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", SYSTEM_PROMPT))),
                "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", question)))),
                "generationConfig", Map.of("maxOutputTokens", 400, "temperature", 0.3));
        try {
            Map<String, Object> res = client.post()
                    .uri("/v1beta/models/" + model + ":generateContent")
                    .header("x-goog-api-key", apiKey)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
            List<Map<String, Object>> candidates = (List<Map<String, Object>>) res.get("candidates");
            Map<String, Object> content = (Map<String, Object>) candidates.get(0).get("content");
            List<Map<String, Object>> parts = (List<Map<String, Object>>) content.get("parts");
            return String.valueOf(parts.get(0).get("text")).trim();
        } catch (Exception e) {
            throw new IllegalStateException("The AI assistant could not answer right now. Please try again later.");
        }
    }
}
