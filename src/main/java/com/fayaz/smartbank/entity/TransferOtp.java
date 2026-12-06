package com.fayaz.smartbank.entity;
import jakarta.persistence.*;
import com.fasterxml.jackson.annotation.JsonIgnore;
import lombok.*;
import java.time.LocalDateTime;
@Entity @Table(name="transfer_otp", indexes=@Index(columnList="transaction_id,created_at"))
@Getter @Setter @Builder @NoArgsConstructor @AllArgsConstructor
public class TransferOtp {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(name="transaction_id",nullable=false) private Long transactionId;
 @JsonIgnore @Column(nullable=false) private String codeHash;
 private LocalDateTime expiresAt;
 private int attempts;
 private boolean used;
 @Column(name="created_at") private LocalDateTime createdAt;
}
