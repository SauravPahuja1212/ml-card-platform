package com.amex.aiplatform.aiservice.model;

import java.util.List;
import java.util.Map;

public class ModelMetadata {
    private String modelVersion;
    private String modelType;
    private String featureVersion;
    private List<String> features;
    private List<String> classes;
    private List<String> actionSpace;
    private Map<String, Double> rewardWeights;
    private Map<String, Double> uxPenalty;
    private Map<String, Double> metrics;
    private String trainingSource;
    private Integer trainingRows;
    private String trainedAt;
    private String lifecycleStage;

    public String getModelVersion() {
        return modelVersion;
    }

    public void setModelVersion(String modelVersion) {
        this.modelVersion = modelVersion;
    }

    public String getModelType() {
        return modelType;
    }

    public void setModelType(String modelType) {
        this.modelType = modelType;
    }

    public String getFeatureVersion() {
        return featureVersion;
    }

    public void setFeatureVersion(String featureVersion) {
        this.featureVersion = featureVersion;
    }

    public List<String> getFeatures() {
        return features;
    }

    public void setFeatures(List<String> features) {
        this.features = features;
    }

    public List<String> getClasses() {
        return classes;
    }

    public void setClasses(List<String> classes) {
        this.classes = classes;
    }

    public List<String> getActionSpace() {
        return actionSpace;
    }

    public void setActionSpace(List<String> actionSpace) {
        this.actionSpace = actionSpace;
    }

    public Map<String, Double> getRewardWeights() {
        return rewardWeights;
    }

    public void setRewardWeights(Map<String, Double> rewardWeights) {
        this.rewardWeights = rewardWeights;
    }

    public Map<String, Double> getUxPenalty() {
        return uxPenalty;
    }

    public void setUxPenalty(Map<String, Double> uxPenalty) {
        this.uxPenalty = uxPenalty;
    }

    public Map<String, Double> getMetrics() {
        return metrics;
    }

    public void setMetrics(Map<String, Double> metrics) {
        this.metrics = metrics;
    }

    public String getTrainingSource() {
        return trainingSource;
    }

    public void setTrainingSource(String trainingSource) {
        this.trainingSource = trainingSource;
    }

    public Integer getTrainingRows() {
        return trainingRows;
    }

    public void setTrainingRows(Integer trainingRows) {
        this.trainingRows = trainingRows;
    }

    public String getTrainedAt() {
        return trainedAt;
    }

    public void setTrainedAt(String trainedAt) {
        this.trainedAt = trainedAt;
    }

    public String getLifecycleStage() {
        return lifecycleStage;
    }

    public void setLifecycleStage(String lifecycleStage) {
        this.lifecycleStage = lifecycleStage;
    }
}
