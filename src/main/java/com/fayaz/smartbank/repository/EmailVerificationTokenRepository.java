package com.fayaz.smartbank.repository;

import com.fayaz.smartbank.entity.EmailVerificationToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface EmailVerificationTokenRepository extends JpaRepository<EmailVerificationToken, Long> {
    Optional<EmailVerificationToken> findTopByEmailOrderByCreatedAtDesc(String email);
    void deleteByEmail(String email);
}
