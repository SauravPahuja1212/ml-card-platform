package com.amex.aiplatform.aiservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public class ShadowPrediction {
    private String action;
    private Double confidence;

    @JsonProperty("model_version")
    private String modelVersion;

    public ShadowPrediction() {
    }

    public ShadowPrediction(String action, Double confidence, String modelVersion) {
        this.action = action;
        this.confidence = confidence;
        this.modelVersion = modelVersion;
    }

    public String getAction() {
        return action;
    }

    public void setAction(String action) {
        this.action = action;
    }

    public Double getConfidence() {
        return confidence;
    }

    public void setConfidence(Double confidence) {
        this.confidence = confidence;
    }

    public String getModelVersion() {
        return modelVersion;
    }

    public void setModelVersion(String modelVersion) {
        this.modelVersion = modelVersion;
    }
}
