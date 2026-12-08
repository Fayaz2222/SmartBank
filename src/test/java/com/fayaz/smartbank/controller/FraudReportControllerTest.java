package com.fayaz.smartbank.controller;

import com.fayaz.smartbank.entity.FraudReport;
import com.fayaz.smartbank.entity.Role;
import com.fayaz.smartbank.entity.User;
import com.fayaz.smartbank.entity.FraudReportMessage;
import com.fayaz.smartbank.repository.FraudReportMessageRepository;
import com.fayaz.smartbank.repository.FraudReportRepository;
import com.fayaz.smartbank.repository.UserRepository;
import com.fayaz.smartbank.service.AssistantService;
import com.fayaz.smartbank.service.MailService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class FraudReportControllerTest {

    private FraudReportRepository repository;
    private FraudReportMessageRepository messages;
    private FraudReportController controller;

    @BeforeEach
    void setUp() {
        repository = mock(FraudReportRepository.class);
        when(repository.save(any(FraudReport.class))).thenAnswer(i -> i.getArgument(0));
        messages = mock(FraudReportMessageRepository.class);
        when(messages.findByReportIdOrderByCreatedAtAsc(any())).thenReturn(List.of());
        UserRepository users = mock(UserRepository.class);
        when(users.findByRole(Role.BANK_OFFICER)).thenReturn(List.of());
        controller = new FraudReportController(repository, messages, users, mock(MailService.class), mock(AssistantService.class));
    }

    private Authentication auth(Role role) {
        User user = new User();
        user.setId(7L);
        user.setUsername("tester");
        user.setRole(role);
        return new UsernamePasswordAuthenticationToken(user, null, List.of());
    }

    @Test
    void customerCanFileAValidReport() {
        var res = controller.create(Map.of("category", "scam", "description", "Someone asked for my OTP by phone"), auth(Role.CUSTOMER));
        assertEquals("OPEN", res.getBody().getStatus());
        assertEquals("SCAM", res.getBody().getCategory());
        assertEquals(7L, res.getBody().getReporterUserId());
    }

    @Test
    void rejectsShortDescriptionAndUnknownCategory() {
        assertThrows(IllegalArgumentException.class,
                () -> controller.create(Map.of("category", "SCAM", "description", "short"), auth(Role.CUSTOMER)));
        assertThrows(IllegalArgumentException.class,
                () -> controller.create(Map.of("category", "NOPE", "description", "long enough description"), auth(Role.CUSTOMER)));
        verify(repository, never()).save(any());
    }

    @Test
    void customersCannotListOrUpdateAllCases() {
        assertThrows(AccessDeniedException.class, () -> controller.all(auth(Role.CUSTOMER)));
        assertThrows(AccessDeniedException.class, () -> controller.update(1L, Map.of("status", "RESOLVED"), auth(Role.CUSTOMER)));
        assertThrows(AccessDeniedException.class, () -> controller.summary(1L, auth(Role.CUSTOMER)));
        assertThrows(AccessDeniedException.class, () -> controller.reply(1L, Map.of("message", "hello"), auth(Role.CUSTOMER)));
    }

    @Test
    void officerCanChangeStatusAndAddNotes() {
        FraudReport report = FraudReport.builder().id(1L).reporterUserId(3L).category("SCAM")
                .description("some description here").status("OPEN").build();
        when(repository.findById(1L)).thenReturn(Optional.of(report));
        var res = controller.update(1L, Map.of("status", "investigating", "notes", "Called customer"), auth(Role.BANK_OFFICER));
        assertEquals("INVESTIGATING", res.getBody().get("status"));
        assertEquals("Called customer", res.getBody().get("officerNotes"));
        assertEquals("tester", res.getBody().get("reviewedBy"));
    }

    @Test
    void officerCannotSetUnknownStatus() {
        FraudReport report = FraudReport.builder().id(1L).reporterUserId(3L).category("SCAM")
                .description("some description here").status("OPEN").build();
        when(repository.findById(1L)).thenReturn(Optional.of(report));
        assertThrows(IllegalArgumentException.class,
                () -> controller.update(1L, Map.of("status", "DELETED"), auth(Role.BANK_OFFICER)));
    }

    @Test
    void officerReplyIsSavedAndEmptyReplyRejected() {
        FraudReport report = FraudReport.builder().id(1L).reporterUserId(3L).category("SCAM")
                .description("some description here").status("OPEN").build();
        when(repository.findById(1L)).thenReturn(Optional.of(report));
        controller.reply(1L, Map.of("message", "We have blocked the beneficiary."), auth(Role.BANK_OFFICER));
        verify(messages).save(any(FraudReportMessage.class));
        assertThrows(IllegalArgumentException.class,
                () -> controller.reply(1L, Map.of("message", " "), auth(Role.BANK_OFFICER)));
    }

    @Test
    void customerViewNeverContainsInternalNotes() {
        FraudReport report = FraudReport.builder().id(1L).reporterUserId(7L).category("SCAM")
                .description("some description here").status("OPEN").officerNotes("secret internal note").build();
        when(repository.findByReporterUserIdOrderByCreatedAtDesc(7L)).thenReturn(List.of(report));
        var view = controller.mine(auth(Role.CUSTOMER)).getBody().get(0);
        assertEquals(false, view.containsKey("officerNotes"));
        assertEquals(false, view.containsKey("reviewedBy"));
    }
}
