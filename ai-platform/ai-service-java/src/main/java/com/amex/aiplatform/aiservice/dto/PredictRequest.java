package com.amex.aiplatform.aiservice.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.Map;

public class PredictRequest {

    @NotBlank
    @JsonProperty("tenantId")
    private String tenantId;

    @NotBlank
    @JsonProperty("journey")
    private String journey;

    @NotNull
    @Valid
    @JsonProperty("context")
    private BehavioralMetrics context;

    @JsonProperty("decision_type")
    private String decisionType;

    @JsonProperty("candidate_action")
    private String candidateAction;

    @JsonProperty("reward_weights")
    private Map<String, Double> rewardWeights;

    @JsonProperty("ux_penalty")
    private Double uxPenalty;

    @JsonProperty("feature_version")
    private String featureVersion;

    @JsonProperty("engineered_features")
    private Map<String, Double> engineeredFeatures;

    @JsonProperty("shadow_mode")
    private Boolean shadowMode;

    public String getTenantId() {
        return tenantId;
    }

    public void setTenantId(String tenantId) {
        this.tenantId = tenantId;
    }

    public String getJourney() {
        return journey;
    }

    public void setJourney(String journey) {
        this.journey = journey;
    }

    public BehavioralMetrics getContext() {
        return context;
    }

    public void setContext(BehavioralMetrics context) {
        this.context = context;
    }

    public String getDecisionType() {
        return decisionType;
    }

    public void setDecisionType(String decisionType) {
        this.decisionType = decisionType;
    }

    public String getCandidateAction() {
        return candidateAction;
    }

    public void setCandidateAction(String candidateAction) {
        this.candidateAction = candidateAction;
    }

    public Map<String, Double> getRewardWeights() {
        return rewardWeights;
    }

    public void setRewardWeights(Map<String, Double> rewardWeights) {
        this.rewardWeights = rewardWeights;
    }

    public Double getUxPenalty() {
        return uxPenalty;
    }

    public void setUxPenalty(Double uxPenalty) {
        this.uxPenalty = uxPenalty;
    }

    public String getFeatureVersion() {
        return featureVersion;
    }

    public void setFeatureVersion(String featureVersion) {
        this.featureVersion = featureVersion;
    }

    public Map<String, Double> getEngineeredFeatures() {
        return engineeredFeatures;
    }

    public void setEngineeredFeatures(Map<String, Double> engineeredFeatures) {
        this.engineeredFeatures = engineeredFeatures;
    }

    public Boolean getShadowMode() {
        return shadowMode;
    }

    public void setShadowMode(Boolean shadowMode) {
        this.shadowMode = shadowMode;
    }
}
