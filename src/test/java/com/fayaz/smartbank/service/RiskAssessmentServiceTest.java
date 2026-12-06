package com.fayaz.smartbank.service;

import com.fayaz.smartbank.entity.RiskLevel;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RiskAssessmentServiceTest {

    private final RiskAssessmentService service = new RiskAssessmentService();

    @Test
    void noSignalsIsLowRisk() {
        var r = service.calculateRisk(false, false, false, false, true);
        assertEquals(0, r.score());
        assertEquals(RiskLevel.LOW, r.riskLevel());
        assertFalse(r.requiresVerification());
    }

    @Test
    void inactiveAccountIsAlwaysHigh() {
        var r = service.calculateRisk(false, false, false, false, false);
        assertEquals(RiskLevel.HIGH, r.riskLevel());
        assertEquals(100, r.score());
    }

    @Test
    void newDeviceAndHighAmountIsMediumAndNeedsVerification() {
        var r = service.calculateRisk(true, false, true, false, true);
        assertEquals(50, r.score());
        assertEquals(RiskLevel.MEDIUM, r.riskLevel());
        assertTrue(r.requiresVerification());
    }

    @Test
    void manySignalsIsHigh() {
        var r = service.calculateRisk(true, true, true, false, true);
        assertEquals(70, r.score());
        assertEquals(RiskLevel.HIGH, r.riskLevel());
    }

    @Test
    void newSignalsAddToScoreAndAreExplained() {
        var r = service.calculateRisk(false, false, false, false, true, true, true);
        assertEquals(25, r.score());
        assertEquals(RiskLevel.LOW, r.riskLevel());
        assertTrue(r.reasons().contains("usual"));
        assertTrue(r.reasons().contains("late at night"));
    }

    @Test
    void unusualAmountPushesBorderlineTransferToMedium() {
        var r = service.calculateRisk(true, false, false, false, true, true, false);
        assertEquals(40, r.score());
        assertEquals(RiskLevel.MEDIUM, r.riskLevel());
    }

    @Test
    void legacyOverloadMatchesNewOverloadWithoutExtraSignals() {
        var a = service.calculateRisk(true, true, false, true, true);
        var b = service.calculateRisk(true, true, false, true, true, false, false);
        assertEquals(a, b);
    }

    @Test
    void scamWordingRequiresVerificationEvenBelowMedium() {
        assertTrue(RiskAssessmentService.hasScamPattern("URGENT: KYC update"));
        assertTrue(RiskAssessmentService.hasScamPattern("job   fee"));
        assertFalse(RiskAssessmentService.hasScamPattern("regular groceries"));
        var r = service.calculateRisk(false,false,false,false,true,false,false,true);
        assertEquals(25,r.score());
        assertEquals(RiskLevel.LOW,r.riskLevel());
        assertTrue(r.requiresVerification());
    }

    @Test
    void scamAndNewBeneficiaryEscalateRisk() {
        var r = service.calculateRisk(false,true,false,false,true,false,false,true);
        assertEquals(60,r.score());
        assertEquals(RiskLevel.MEDIUM,r.riskLevel());
        assertTrue(r.requiresVerification());
        var high = service.calculateRisk(false,true,false,false,true,false,true,true);
        assertEquals(70,high.score());
        assertEquals(RiskLevel.HIGH,high.riskLevel());
        assertFalse(high.requiresVerification());
    }
}
