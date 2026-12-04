package com.fayaz.smartbank.service;

import com.fayaz.smartbank.entity.Account;
import com.fayaz.smartbank.entity.AccountStatus;
import com.fayaz.smartbank.entity.AccountType;
import com.fayaz.smartbank.entity.Customer;
import com.fayaz.smartbank.entity.CustomerStatus;
import com.fayaz.smartbank.entity.KycStatus;
import com.fayaz.smartbank.entity.Role;
import com.fayaz.smartbank.entity.User;
import com.fayaz.smartbank.entity.UserStatus;
import com.fayaz.smartbank.repository.AccountRepository;
import com.fayaz.smartbank.repository.CustomerRepository;
import com.fayaz.smartbank.repository.UserRepository;
import com.fayaz.smartbank.repository.PasswordResetTokenRepository;
import com.fayaz.smartbank.repository.EmailVerificationTokenRepository;
import com.fayaz.smartbank.entity.EmailVerificationToken;
import com.fayaz.smartbank.entity.PasswordResetToken;
import com.fayaz.smartbank.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import java.time.LocalDateTime;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final CustomerRepository customerRepository;
    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final PasswordResetTokenRepository passwordResetTokenRepository;
    private final JavaMailSender mailSender;
    private final EmailVerificationTokenRepository emailVerificationTokenRepository;

    @Value("${smartbank.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    @Value("${spring.mail.username:}")
    private String mailFrom;

    // =========================================================
    // REGISTER NEW CUSTOMER - EMAIL VERIFICATION
    // =========================================================

    @Transactional
    public RegistrationResponse register(String username, String email, String password) {
        String cleanUsername = username == null ? "" : username.trim();
        String cleanEmail = email == null ? "" : email.trim().toLowerCase();

        if (!cleanEmail.matches("^[a-zA-Z0-9._%+-]+@gmail\\.com$")) {
            throw new RuntimeException("Only valid Gmail addresses are accepted.");
        }
        if (userRepository.existsByUsername(cleanUsername)) {
            throw new RuntimeException("Username already exists");
        }
        if (userRepository.existsByEmail(cleanEmail)) {
            throw new RuntimeException("Email already exists");
        }

        emailVerificationTokenRepository.deleteByEmail(cleanEmail);
        String otp = String.format("%06d", java.util.concurrent.ThreadLocalRandom.current().nextInt(1_000_000));
        EmailVerificationToken verification = EmailVerificationToken.builder()
                .username(cleanUsername)
                .email(cleanEmail)
                .passwordHash(passwordEncoder.encode(password))
                .otpHash(passwordEncoder.encode(otp))
                .expiresAt(LocalDateTime.now().plusMinutes(5))
                .attempts(0)
                .used(false)
                .createdAt(LocalDateTime.now())
                .build();
        emailVerificationTokenRepository.save(verification);

        sendVerificationEmail(cleanUsername, cleanEmail, otp);
        return new RegistrationResponse("Verification code sent to your Gmail address. The code expires in 5 minutes.", cleanEmail);
    }

    @Transactional
    public AuthResponse verifyRegistration(String email, String otp) {
        String cleanEmail = email == null ? "" : email.trim().toLowerCase();
        EmailVerificationToken verification = emailVerificationTokenRepository.findTopByEmailOrderByCreatedAtDesc(cleanEmail)
                .orElseThrow(() -> new RuntimeException("No active verification request was found."));
        if (verification.isUsed() || verification.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new RuntimeException("Verification code has expired. Please register again.");
        }
        if (verification.getAttempts() >= 5) {
            throw new RuntimeException("Too many incorrect verification attempts. Please register again.");
        }
        if (!passwordEncoder.matches(otp == null ? "" : otp.trim(), verification.getOtpHash())) {
            verification.setAttempts(verification.getAttempts() + 1);
            emailVerificationTokenRepository.save(verification);
            throw new RuntimeException("Invalid verification code.");
        }
        if (userRepository.existsByUsername(verification.getUsername())) throw new RuntimeException("Username already exists");
        if (userRepository.existsByEmail(verification.getEmail())) throw new RuntimeException("Email already exists");

        User user = User.builder()
                .username(verification.getUsername())
                .email(verification.getEmail())
                .password(verification.getPasswordHash())
                .role(Role.CUSTOMER)
                .status(UserStatus.ACTIVE)
                .build();
        userRepository.save(user);

        Customer customer = Customer.builder().user(user).customerNumber(generateCustomerNumber())
                .fullName(user.getUsername()).phone(generateTemporaryPhone())
                .dateOfBirth(LocalDate.of(2000, 1, 1)).kycStatus(KycStatus.PENDING)
                .status(CustomerStatus.ACTIVE).build();
        customerRepository.save(customer);

        Account account = Account.builder().customer(customer).accountNumber(generateAccountNumber())
                .accountType(AccountType.SAVINGS).balance(BigDecimal.ZERO).currency("INR")
                .ifscCode("SBNK0000001").status(AccountStatus.ACTIVE).build();
        accountRepository.save(account);

        verification.setUsed(true);
        emailVerificationTokenRepository.save(verification);

        String token = jwtService.generateToken(user.getUsername(), user.getRole().name());
        return new AuthResponse(token, user.getUsername(), user.getEmail(), user.getRole().name());
    }

    private void sendVerificationEmail(String username, String email, String otp) {
        if (mailFrom == null || mailFrom.isBlank()) {
            throw new IllegalStateException("Registration email is not configured. Set SMARTBANK_MAIL_USERNAME and SMARTBANK_MAIL_PASSWORD.");
        }
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(mailFrom);
        message.setTo(email);
        message.setSubject("SmartBank Email Verification");
        message.setText("Dear " + username + ",\n\nYour SmartBank verification code is: " + otp + "\n\n" +
                "This code expires in 5 minutes and can be used up to 5 times.\n\n" +
                "If you did not request a SmartBank account, ignore this email.\n\nSmartBank Security Team");
        mailSender.send(message);
    }

    // =========================================================
    // LOGIN
    // =========================================================

    public AuthResponse login(
            String username,
            String password
    ) {

        User user = userRepository.findByUsername(username)
                .orElseThrow(() ->
                        new RuntimeException(
                                "Invalid username or password"
                        )
                );

        if (user.getStatus() != UserStatus.ACTIVE) {
            throw new RuntimeException(
                    "User account is not active"
            );
        }

        if (!passwordEncoder.matches(
                password,
                user.getPassword()
        )) {
            throw new RuntimeException(
                    "Invalid username or password"
            );
        }

        String token = jwtService.generateToken(
                user.getUsername(),
                user.getRole().name()
        );

        return new AuthResponse(
                token,
                user.getUsername(),
                user.getEmail(),
                user.getRole().name()
        );
    }

    // =========================================================
    // CHANGE PASSWORD
    // =========================================================

    public void changePassword(
            User user,
            String currentPassword,
            String newPassword
    ) {

        if (!passwordEncoder.matches(
                currentPassword,
                user.getPassword()
        )) {
            throw new RuntimeException(
                    "Current password is incorrect"
            );
        }

        if (passwordEncoder.matches(
                newPassword,
                user.getPassword()
        )) {
            throw new RuntimeException(
                    "New password must be different from current password"
            );
        }

        user.setPassword(
                passwordEncoder.encode(newPassword)
        );

        userRepository.save(user);
    }


    @Transactional
    public String requestPasswordReset(String usernameOrEmail) {
        String value = usernameOrEmail == null ? "" : usernameOrEmail.trim();
        User user = userRepository.findByUsername(value)
                .or(() -> userRepository.findByEmail(value.toLowerCase()))
                .orElseThrow(() -> new RuntimeException("No SmartBank account was found for those details"));

        passwordResetTokenRepository.deleteByUserId(user.getId());
        String token = UUID.randomUUID().toString().replace("-", "");
        LocalDateTime expiresAt = LocalDateTime.now().plusMinutes(10);
        passwordResetTokenRepository.save(PasswordResetToken.builder()
                .user(user)
                .token(token)
                .expiresAt(expiresAt)
                .used(false)
                .build());

        String resetLink = frontendUrl.replaceAll("/$", "") + "/?resetToken=" + token;

        if (mailFrom == null || mailFrom.isBlank()) {
            throw new IllegalStateException("Password reset email is not configured. Set spring.mail.username and SMTP settings.");
        }

        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(mailFrom);
        message.setTo(user.getEmail());
        message.setSubject("SmartBank Password Reset");
        message.setText("Dear " + user.getUsername() + ",\n\n"
                + "We received a request to reset your SmartBank password.\n\n"
                + "Use the secure link below to choose a new password:\n"
                + resetLink + "\n\n"
                + "This link expires in 10 minutes and can only be used once.\n\n"
                + "If you did not request this change, you can safely ignore this email.\n\n"
                + "SmartBank Security Team");
        mailSender.send(message);

        return token;
    }

    @Transactional
    public void resetPassword(String token, String newPassword) {
        PasswordResetToken resetToken = passwordResetTokenRepository.findByToken(token == null ? "" : token.trim())
                .orElseThrow(() -> new RuntimeException("Invalid or expired password reset token"));
        if (resetToken.isUsed() || resetToken.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new RuntimeException("Invalid or expired password reset token");
        }
        User user = resetToken.getUser();
        if (passwordEncoder.matches(newPassword, user.getPassword())) {
            throw new RuntimeException("New password must be different from the current password");
        }
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        resetToken.setUsed(true);
        passwordResetTokenRepository.save(resetToken);
    }

    // =========================================================
    // GENERATE CUSTOMER NUMBER
    // =========================================================

    private String generateCustomerNumber() {

        String customerNumber;

        do {
            customerNumber =
                    "CUST"
                    + (100000
                    + (int) (Math.random() * 900000));

        } while (
                customerRepository
                        .existsByCustomerNumber(customerNumber)
        );

        return customerNumber;
    }

    // =========================================================
    // GENERATE ACCOUNT NUMBER
    // =========================================================

    private String generateAccountNumber() {

        String accountNumber;

        do {
            accountNumber =
                    "20"
                    + (1000000000L
                    + (long) (Math.random() * 9000000000L));

        } while (
                accountRepository
                        .existsByAccountNumber(accountNumber)
        );

        return accountNumber;
    }

    // =========================================================
    // GENERATE TEMPORARY PHONE NUMBER
    // =========================================================

    private String generateTemporaryPhone() {

        long number = Math.abs(
                UUID.randomUUID().getMostSignificantBits()
        ) % 1000000000L;

        return "9" + String.format(
                "%09d",
                number
        );
    }

    // =========================================================
    // AUTH RESPONSE
    // =========================================================

    public record RegistrationResponse(String message, String email) {}

    public record AuthResponse(
            String token,
            String username,
            String email,
            String role
    ) {
    }
}