package com.amex.aiplatform.aiservice.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

@JsonInclude(JsonInclude.Include.NON_NULL)
public class PredictResponse {
    private Double score;
    private Double confidence;
    private String action;

    @JsonProperty("model_version")
    private String modelVersion;

    private String message;

    @JsonProperty("drop_off_risk")
    private Double dropOffRisk;

    @JsonProperty("drop_off_confidence")
    private String dropOffConfidence;

    @JsonProperty("expected_reward")
    private Double expectedReward;

    @JsonProperty("feature_version")
    private String featureVersion;

    @JsonProperty("top_factors")
    private List<FeatureImpact> topFactors;

    private ShadowPrediction shadow;

    public Double getScore() {
        return score;
    }

    public void setScore(Double score) {
        this.score = score;
    }

    public Double getConfidence() {
        return confidence;
    }

    public void setConfidence(Double confidence) {
        this.confidence = confidence;
    }

    public String getAction() {
        return action;
    }

    public void setAction(String action) {
        this.action = action;
    }

    public String getModelVersion() {
        return modelVersion;
    }

    public void setModelVersion(String modelVersion) {
        this.modelVersion = modelVersion;
    }

    public String getMessage() {
        return message;
    }

    public void setMessage(String message) {
        this.message = message;
    }

    public Double getDropOffRisk() {
        return dropOffRisk;
    }

    public void setDropOffRisk(Double dropOffRisk) {
        this.dropOffRisk = dropOffRisk;
    }

    public String getDropOffConfidence() {
        return dropOffConfidence;
    }

    public void setDropOffConfidence(String dropOffConfidence) {
        this.dropOffConfidence = dropOffConfidence;
    }

    public Double getExpectedReward() {
        return expectedReward;
    }

    public void setExpectedReward(Double expectedReward) {
        this.expectedReward = expectedReward;
    }

    public String getFeatureVersion() {
        return featureVersion;
    }

    public void setFeatureVersion(String featureVersion) {
        this.featureVersion = featureVersion;
    }

    public List<FeatureImpact> getTopFactors() {
        return topFactors;
    }

    public void setTopFactors(List<FeatureImpact> topFactors) {
        this.topFactors = topFactors;
    }

    public ShadowPrediction getShadow() {
        return shadow;
    }

    public void setShadow(ShadowPrediction shadow) {
        this.shadow = shadow;
    }
}
