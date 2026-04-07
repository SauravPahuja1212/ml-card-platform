package com.amex.aiplatform.aiservice.feature;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.amex.aiplatform.aiservice.dto.BehavioralMetrics;
import java.util.Map;
import org.junit.jupiter.api.Test;

class FeatureBuilderTest {

    private final FeatureBuilder featureBuilder = new FeatureBuilder();

    @Test
    void shouldBuildDeterministicFeatureVectorAndDerivedMetrics() {
        BehavioralMetrics metrics = new BehavioralMetrics();
        metrics.setTimeSpent(5000.0);
        metrics.setKeystrokes(10.0);
        metrics.setBackspaces(3.0);
        metrics.setFocusCount(2.0);
        metrics.setErrors(1.0);
        metrics.setProgressRatio(0.4);
        metrics.setStepIndex(2.0);
        metrics.setSessionAgeMs(15000.0);
        metrics.setConsecutiveValidInputs(6.0);
        metrics.setPhase("in_form");
        metrics.setField("annualIncome");

        FeatureVector fv = featureBuilder.build(metrics, null, null);

        assertEquals(FeatureSpec.FEATURE_VERSION, fv.getFeatureVersion());
        assertEquals(FeatureSpec.FEATURE_NAMES.size(), fv.getFeatures().length);
        assertEquals(5006.0, fv.getFeatureMap().get("hesitation_score"), 0.0001);
        assertEquals(0.0004, fv.getFeatureMap().get("focus_switch_rate"), 0.0001);
        assertEquals(3.0, fv.getFeatureMap().get("field_type_code"), 0.0001);
        assertTrue(fv.getValidation().isValid());
    }

    @Test
    void shouldApplyFeatureOverridesAndEmitWarnings() {
        BehavioralMetrics metrics = new BehavioralMetrics();
        metrics.setTimeSpent(10000.0);
        metrics.setKeystrokes(0.0);
        metrics.setBackspaces(4.0);
        metrics.setFocusCount(2.0);
        metrics.setErrors(0.0);
        metrics.setProgressRatio(0.2);
        metrics.setStepIndex(1.0);

        FeatureVector fv = featureBuilder.build(metrics, "email", Map.of("typing_speed", 7.2));

        assertEquals(7.2, fv.getFeatureMap().get("typing_speed"), 0.0001);
        assertFalse(fv.getValidation().getWarnings().isEmpty());
        assertTrue(fv.getValidation().getWarnings().contains("suspicious:time_spent_without_keystrokes"));
    }
}
