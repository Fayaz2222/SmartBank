package com.fayaz.smartbank.entity;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "customer_notifications", indexes = @Index(name = "idx_notification_customer", columnList = "customer_id,created_at"))
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CustomerNotification {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @JsonIgnore
    @Column(name = "customer_id", nullable = false)
    private Long customerId;
    @JsonIgnore
    @Column(nullable = false)
    private String email;
    private String reference;
    private String title;
    @Column(length = 1000)
    private String message;
    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
    private LocalDateTime readAt;
    @JsonIgnore
    private LocalDateTime sentAt;
    @JsonIgnore
    private LocalDateTime nextAttemptAt;
    @JsonIgnore
    private int emailAttempts;
}
