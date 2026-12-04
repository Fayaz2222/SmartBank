package com.fayaz.smartbank.service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/**
 * Sends email either through an HTTPS relay (e.g. a Google Apps Script web app,
 * for hosts that block SMTP) or, if no relay is configured, through SMTP.
 */
@Service
public class MailService {

    private final JavaMailSender mailSender;
    private final HttpClient http = HttpClient.newBuilder()
            .followRedirects(HttpClient.Redirect.ALWAYS)
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Value("${smartbank.mail.relay-url:}")
    private String relayUrl;

    @Value("${smartbank.mail.relay-secret:}")
    private String relaySecret;

    @Value("${spring.mail.username:}")
    private String smtpFrom;

    public MailService(JavaMailSender mailSender) {
        this.mailSender = mailSender;
    }

    public boolean isConfigured() {
        return !relayUrl.isBlank() || !smtpFrom.isBlank();
    }

    public void send(String to, String subject, String text) {
        if (!isConfigured()) {
            throw new IllegalStateException(
                    "Email is not configured. Set SMARTBANK_MAIL_RELAY_URL and SMARTBANK_MAIL_RELAY_SECRET "
                            + "(or SMARTBANK_MAIL_USERNAME and SMARTBANK_MAIL_PASSWORD for SMTP).");
        }
        if (!relayUrl.isBlank()) {
            sendViaRelay(to, subject, text);
            return;
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(smtpFrom);
        message.setTo(to);
        message.setSubject(subject);
        message.setText(text);
        mailSender.send(message);
    }

    private void sendViaRelay(String to, String subject, String text) {
        try {
            String body = "{\"secret\":" + json(relaySecret) + ",\"to\":" + json(to)
                    + ",\"subject\":" + json(subject) + ",\"text\":" + json(text) + "}";
            HttpRequest request = HttpRequest.newBuilder(URI.create(relayUrl))
                    .timeout(Duration.ofSeconds(20))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 300 || !response.body().contains("\"ok\":true")) {
                throw new IllegalStateException("Email relay rejected the message (HTTP "
                        + response.statusCode() + "): " + response.body());
            }
        } catch (IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("Could not send email: " + e.getMessage(), e);
        }
    }

    private static String json(String v) {
        StringBuilder sb = new StringBuilder("\"");
        for (char c : v.toCharArray()) {
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 0x20) sb.append(String.format("\\u%04x", (int) c));
                    else sb.append(c);
                }
            }
        }
        return sb.append('"').toString();
    }
}
