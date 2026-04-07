package com.amex.aiplatform.aiservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;

public class BehavioralMetrics {

    @NotNull
    @JsonProperty("time_spent")
    private Double timeSpent;

    @NotNull
    @JsonProperty("keystrokes")
    private Double keystrokes;

    @NotNull
    @JsonProperty("backspaces")
    private Double backspaces;

    @NotNull
    @JsonProperty("focus_count")
    private Double focusCount;

    @JsonProperty("errors")
    private Double errors = 0.0;

    @JsonProperty("step_index")
    private Double stepIndex = 1.0;

    @JsonProperty("progress_ratio")
    private Double progressRatio = 0.0;

    @JsonProperty("session_age_ms")
    private Double sessionAgeMs = 0.0;

    @JsonProperty("fields_touched")
    private Double fieldsTouched = 0.0;

    @JsonProperty("consecutive_valid_inputs")
    private Double consecutiveValidInputs = 0.0;

    @JsonProperty("phase")
    private String phase;

    @JsonProperty("active_field")
    private String activeField;

    @JsonProperty("field")
    private String field;

    public Double getTimeSpent() {
        return timeSpent;
    }

    public void setTimeSpent(Double timeSpent) {
        this.timeSpent = timeSpent;
    }

    public Double getKeystrokes() {
        return keystrokes;
    }

    public void setKeystrokes(Double keystrokes) {
        this.keystrokes = keystrokes;
    }

    public Double getBackspaces() {
        return backspaces;
    }

    public void setBackspaces(Double backspaces) {
        this.backspaces = backspaces;
    }

    public Double getFocusCount() {
        return focusCount;
    }

    public void setFocusCount(Double focusCount) {
        this.focusCount = focusCount;
    }

    public Double getErrors() {
        return errors;
    }

    public void setErrors(Double errors) {
        this.errors = errors;
    }

    public Double getStepIndex() {
        return stepIndex;
    }

    public void setStepIndex(Double stepIndex) {
        this.stepIndex = stepIndex;
    }

    public Double getProgressRatio() {
        return progressRatio;
    }

    public void setProgressRatio(Double progressRatio) {
        this.progressRatio = progressRatio;
    }

    public Double getSessionAgeMs() {
        return sessionAgeMs;
    }

    public void setSessionAgeMs(Double sessionAgeMs) {
        this.sessionAgeMs = sessionAgeMs;
    }

    public Double getFieldsTouched() {
        return fieldsTouched;
    }

    public void setFieldsTouched(Double fieldsTouched) {
        this.fieldsTouched = fieldsTouched;
    }

    public Double getConsecutiveValidInputs() {
        return consecutiveValidInputs;
    }

    public void setConsecutiveValidInputs(Double consecutiveValidInputs) {
        this.consecutiveValidInputs = consecutiveValidInputs;
    }

    public String getPhase() {
        return phase;
    }

    public void setPhase(String phase) {
        this.phase = phase;
    }

    public String getActiveField() {
        return activeField;
    }

    public void setActiveField(String activeField) {
        this.activeField = activeField;
    }

    public String getField() {
        return field;
    }

    public void setField(String field) {
        this.field = field;
    }
}
