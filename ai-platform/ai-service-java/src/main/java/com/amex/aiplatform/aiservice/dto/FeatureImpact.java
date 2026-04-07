package com.amex.aiplatform.aiservice.dto;

public class FeatureImpact {
    private String feature;
    private String impact;

    public FeatureImpact() {
    }

    public FeatureImpact(String feature, String impact) {
        this.feature = feature;
        this.impact = impact;
    }

    public String getFeature() {
        return feature;
    }

    public void setFeature(String feature) {
        this.feature = feature;
    }

    public String getImpact() {
        return impact;
    }

    public void setImpact(String impact) {
        this.impact = impact;
    }
}
