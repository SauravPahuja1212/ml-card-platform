package com.amex.aiplatform.aiservice.feature;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class FeatureValidation {
    private final boolean valid;
    private final List<String> errors;
    private final List<String> warnings;

    public FeatureValidation(boolean valid, List<String> errors, List<String> warnings) {
        this.valid = valid;
        this.errors = new ArrayList<>(errors);
        this.warnings = new ArrayList<>(warnings);
    }

    public boolean isValid() {
        return valid;
    }

    public List<String> getErrors() {
        return Collections.unmodifiableList(errors);
    }

    public List<String> getWarnings() {
        return Collections.unmodifiableList(warnings);
    }
}
