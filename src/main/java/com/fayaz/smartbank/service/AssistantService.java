package com.fayaz.smartbank.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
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

    @Value("${smartbank.gemini.model:auto}")
    private String model;

    private static final Logger log = LoggerFactory.getLogger(AssistantService.class);

    /** Preferred models, newest cheap-and-fast first; the first one the key can use wins. */
    private static final List<String> PREFERRED = List.of(
            "gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-3-flash", "gemini-3.5-flash");

    private volatile String resolvedModel;

    private final RestClient client = RestClient.create("https://generativelanguage.googleapis.com");

    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    /** Google retires models regularly, so unless one is pinned we pick a live one from ListModels. */
    @SuppressWarnings("unchecked")
    private String resolveModel() {
        if (model != null && !model.isBlank() && !"auto".equalsIgnoreCase(model)) {
            return model;
        }
        String cached = resolvedModel;
        if (cached != null) {
            return cached;
        }
        Map<String, Object> res = client.get()
                .uri("/v1beta/models?pageSize=200")
                .header("x-goog-api-key", apiKey)
                .retrieve()
                .body(Map.class);
        List<Map<String, Object>> models = (List<Map<String, Object>>) res.get("models");
        java.util.List<String> usable = new java.util.ArrayList<>();
        for (Map<String, Object> m : models) {
            Object methods = m.get("supportedGenerationMethods");
            if (methods instanceof List<?> l && l.contains("generateContent")) {
                usable.add(String.valueOf(m.get("name")).replace("models/", ""));
            }
        }
        for (String want : PREFERRED) {
            if (usable.contains(want)) {
                resolvedModel = want;
                log.info("Gemini model selected: {}", want);
                return want;
            }
        }
        for (String name : usable) {
            if (name.startsWith("gemini-") && name.contains("flash") && !name.contains("preview")
                    && !name.contains("live") && !name.contains("tts") && !name.contains("image")) {
                resolvedModel = name;
                log.info("Gemini model selected (fallback): {}", name);
                return name;
            }
        }
        throw new IllegalStateException("No usable Gemini model for this key.");
    }

    @SuppressWarnings("unchecked")
    public String ask(String question) {
        if (!isConfigured()) {
            throw new IllegalStateException("The AI assistant is not available yet.");
        }
        Map<String, Object> body = Map.of(
                "systemInstruction", Map.of("parts", List.of(Map.of("text", SYSTEM_PROMPT))),
                "contents", List.of(Map.of("role", "user", "parts", List.of(Map.of("text", question)))),
                "generationConfig", Map.of("maxOutputTokens", 1024, "temperature", 0.3));
        try {
            Map<String, Object> res = client.post()
                    .uri("/v1beta/models/" + resolveModel() + ":generateContent")
                    .header("x-goog-api-key", apiKey)
                    .body(body)
                    .retrieve()
                    .body(Map.class);
            List<Map<String, Object>> candidates = (List<Map<String, Object>>) res.get("candidates");
            Map<String, Object> content = (Map<String, Object>) candidates.get(0).get("content");
            List<Map<String, Object>> parts = (List<Map<String, Object>>) content.get("parts");
            StringBuilder out = new StringBuilder();
            for (Map<String, Object> part : parts) {
                if (part.get("text") != null && !Boolean.TRUE.equals(part.get("thought"))) {
                    out.append(part.get("text"));
                }
            }
            if (out.toString().isBlank()) {
                throw new IllegalStateException("Empty response from model");
            }
            return out.toString().trim();
        } catch (Exception e) {
            log.warn("Gemini request failed: {}", e.getMessage());
            resolvedModel = null;
            throw new IllegalStateException("The AI assistant could not answer right now. Please try again later.");
        }
    }
}
