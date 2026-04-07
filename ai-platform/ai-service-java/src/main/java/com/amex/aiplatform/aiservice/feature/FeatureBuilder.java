package com.amex.aiplatform.aiservice.feature;

import com.amex.aiplatform.aiservice.dto.BehavioralMetrics;
import com.amex.aiplatform.aiservice.util.MathUtils;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class FeatureBuilder {

    public FeatureVector build(BehavioralMetrics context, String scopeField, Map<String, Double> overrides) {
        Map<String, Double> featureMap = buildFeatureMap(context, scopeField);
        if (overrides != null) {
            for (Map.Entry<String, Double> entry : overrides.entrySet()) {
                if (entry.getValue() != null) {
                    featureMap.put(entry.getKey(), toNumber(entry.getValue(), 0));
                }
            }
        }

        FeatureValidation validation = validateInputs(context);
        Map<String, Double> raw = new LinkedHashMap<>();
        for (String f : FeatureSpec.BASE_FEATURES) {
            raw.put(f, featureMap.getOrDefault(f, 0.0));
        }

        Map<String, Double> derived = new LinkedHashMap<>();
        for (String f : FeatureSpec.DERIVED_FEATURES) {
            derived.put(f, featureMap.getOrDefault(f, 0.0));
        }

        double[] ordered = new double[FeatureSpec.FEATURE_NAMES.size()];
        for (int i = 0; i < FeatureSpec.FEATURE_NAMES.size(); i++) {
            String name = FeatureSpec.FEATURE_NAMES.get(i);
            ordered[i] = featureMap.getOrDefault(name, 0.0);
        }

        return new FeatureVector(
            FeatureSpec.FEATURE_VERSION,
            ordered,
            featureMap,
            raw,
            derived,
            validation
        );
    }

    public Map<String, Double> buildFeatureMap(BehavioralMetrics context, String scopeField) {
        double timeSpent = Math.max(0, toNumber(context.getTimeSpent(), 0));
        double keystrokes = Math.max(0, toNumber(context.getKeystrokes(), 0));
        double backspaces = Math.max(0, toNumber(context.getBackspaces(), 0));
        double focusCount = Math.max(0, toNumber(context.getFocusCount(), 0));
        double errors = Math.max(0, toNumber(context.getErrors(), 0));
        double progressRatio = MathUtils.clip(toNumber(context.getProgressRatio(), 0), 0, 1);
        double stepIndex = Math.max(1, toNumber(context.getStepIndex(), 1));
        double phaseCode = "pre_form".equalsIgnoreCase(nullSafe(context.getPhase())) ? 0.0 : 1.0;
        double sessionAgeSeconds = Math.max(0, toNumber(context.getSessionAgeMs(), 0) / 1000.0);
        double consecutiveValidInputs = Math.max(0, toNumber(context.getConsecutiveValidInputs(), 0));
        double fieldTypeCode = fieldTypeCode(resolveFieldName(context, scopeField));

        double hesitationScore = timeSpent + backspaces * 2.0;
        double typingSpeed = keystrokes / Math.max(timeSpent, 1.0);
        double errorRatio = backspaces / Math.max(keystrokes, 1.0);
        double progressRate = progressRatio / Math.max(sessionAgeSeconds, 1.0);
        double focusIntensity = focusCount / Math.max(keystrokes, 1.0);
        double focusSwitchRate = focusCount / Math.max(timeSpent, 1.0);
        double stabilityScore = consecutiveValidInputs / Math.max(keystrokes, 1.0);

        Map<String, Double> map = new LinkedHashMap<>();
        map.put("time_spent", timeSpent);
        map.put("keystrokes", keystrokes);
        map.put("backspaces", backspaces);
        map.put("focus_count", focusCount);
        map.put("errors", errors);
        map.put("progress_ratio", progressRatio);
        map.put("step_index", stepIndex);
        map.put("phase_code", phaseCode);
        map.put("field_type_code", fieldTypeCode);
        map.put("session_age_seconds", sessionAgeSeconds);
        map.put("hesitation_score", hesitationScore);
        map.put("typing_speed", typingSpeed);
        map.put("error_ratio", errorRatio);
        map.put("progress_rate", progressRate);
        map.put("focus_intensity", focusIntensity);
        map.put("focus_switch_rate", focusSwitchRate);
        map.put("stability_score", stabilityScore);
        return map;
    }

    public FeatureValidation validateInputs(BehavioralMetrics context) {
        List<String> errors = new ArrayList<>();
        List<String> warnings = new ArrayList<>();

        double timeSpent = Math.max(0, toNumber(context.getTimeSpent(), 0));
        double keystrokes = Math.max(0, toNumber(context.getKeystrokes(), 0));
        double backspaces = Math.max(0, toNumber(context.getBackspaces(), 0));
        double focusCount = Math.max(0, toNumber(context.getFocusCount(), 0));
        double progressRatio = toNumber(context.getProgressRatio(), 0);

        if (timeSpent > 0 && keystrokes == 0) {
            warnings.add("suspicious:time_spent_without_keystrokes");
        }
        if (backspaces > keystrokes) {
            warnings.add("suspicious:backspaces_exceed_keystrokes");
        }
        if (focusCount > 0 && timeSpent == 0) {
            warnings.add("suspicious:focus_without_time_spent");
        }
        if (progressRatio < 0 || progressRatio > 1) {
            errors.add("invalid:progress_ratio_out_of_range");
        }
        if (timeSpent > 120000) {
            warnings.add("outlier:time_spent");
        }
        if (keystrokes > 400) {
            warnings.add("outlier:keystrokes");
        }

        return new FeatureValidation(errors.isEmpty(), errors, warnings);
    }

    private double fieldTypeCode(String fieldName) {
        String f = nullSafe(fieldName).toLowerCase();
        if (f.isBlank()) {
            return 0.0;
        }
        if (f.contains("email")) {
            return 1.0;
        }
        if (f.contains("phone")) {
            return 2.0;
        }
        if (f.contains("income") || f.contains("amount")) {
            return 3.0;
        }
        if (f.contains("identity") || f.contains("ssn") || f.contains("ni") || f.contains("pan")) {
            return 4.0;
        }
        return 0.0;
    }

    private String resolveFieldName(BehavioralMetrics context, String scopeField) {
        if (!nullSafe(context.getActiveField()).isBlank()) {
            return context.getActiveField();
        }
        if (!nullSafe(context.getField()).isBlank()) {
            return context.getField();
        }
        return nullSafe(scopeField);
    }

    private double toNumber(Number value, double fallback) {
        return value == null ? fallback : value.doubleValue();
    }

    private String nullSafe(String value) {
        return value == null ? "" : value;
    }
}
