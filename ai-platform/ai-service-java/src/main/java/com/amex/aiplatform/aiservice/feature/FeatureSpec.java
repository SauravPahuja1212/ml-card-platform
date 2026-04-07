package com.amex.aiplatform.aiservice.feature;

import java.util.List;

public final class FeatureSpec {

    public static final String FEATURE_VERSION = "fb_v2";

    public static final List<String> BASE_FEATURES = List.of(
        "time_spent",
        "keystrokes",
        "backspaces",
        "focus_count",
        "errors",
        "progress_ratio",
        "step_index",
        "phase_code",
        "field_type_code",
        "session_age_seconds"
    );

    public static final List<String> DERIVED_FEATURES = List.of(
        "hesitation_score",
        "typing_speed",
        "error_ratio",
        "progress_rate",
        "focus_intensity",
        "focus_switch_rate",
        "stability_score"
    );

    public static final List<String> FEATURE_NAMES = List.of(
        "time_spent",
        "keystrokes",
        "backspaces",
        "focus_count",
        "errors",
        "progress_ratio",
        "step_index",
        "phase_code",
        "field_type_code",
        "session_age_seconds",
        "hesitation_score",
        "typing_speed",
        "error_ratio",
        "progress_rate",
        "focus_intensity",
        "focus_switch_rate",
        "stability_score"
    );

    private FeatureSpec() {
    }
}
