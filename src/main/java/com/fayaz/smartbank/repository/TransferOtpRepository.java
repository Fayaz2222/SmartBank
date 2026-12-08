package com.fayaz.smartbank.repository;
import com.fayaz.smartbank.entity.TransferOtp;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface TransferOtpRepository extends JpaRepository<TransferOtp,Long> {
 Optional<TransferOtp> findFirstByTransactionIdOrderByIdDesc(Long transactionId);
 long countByTransactionId(Long transactionId);
}
