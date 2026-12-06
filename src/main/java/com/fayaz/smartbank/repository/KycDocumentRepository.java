package com.fayaz.smartbank.repository;
import com.fayaz.smartbank.entity.KycDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface KycDocumentRepository extends JpaRepository<KycDocument,Long> {
    Optional<KycDocument> findBySubmissionIdAndKind(Long submissionId,String kind);
}
