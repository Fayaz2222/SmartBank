package com.fayaz.smartbank.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

class AssistantServiceTest {

    @Test
    void withoutKeyItIsUnavailableAndNeverInventsAnAnswer() {
        AssistantService service = new AssistantService();
        assertFalse(service.isConfigured());
        assertThrows(IllegalStateException.class, () -> service.ask("hello"));
        assertThrows(IllegalStateException.class, () -> service.summarizeCase("SCAM", null, "something happened"));
    }
}
