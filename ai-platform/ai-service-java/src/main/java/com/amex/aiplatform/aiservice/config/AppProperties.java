package com.amex.aiplatform.aiservice.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private String modelPath = "/models";
    private String modelReloadKey = "";
    private boolean bootstrapModels = true;
    private int bootstrapRows = 2400;
    private int bootstrapPolicyContexts = 1400;
    private boolean enableRealTraining = true;
    private String trainingMongoUri = "";
    private String trainingMongoDatabase = "ai-platform";
    private int minRealRows = 600;
    private int minRealPolicyRows = 400;
    private int trainingLookbackDays = 30;
    private String modelRegistryFile = "model_registry.json";
    private double promotionMaxRegression = 0.06;
    private double minActionAccuracy = 0.58;
    private double minActionMacroF1 = 0.52;
    private double maxActionLogLoss = 1.2;
    private double minDropoffAuc = 0.60;
    private double maxDropoffBrier = 0.28;
    private double minPolicyR2 = 0.0;
    private double maxPolicyRmse = 0.36;
    private double maxSegmentGap = 0.25;

    public String getModelPath() {
        return modelPath;
    }

    public void setModelPath(String modelPath) {
        this.modelPath = modelPath;
    }

    public String getModelReloadKey() {
        return modelReloadKey;
    }

    public void setModelReloadKey(String modelReloadKey) {
        this.modelReloadKey = modelReloadKey;
    }

    public boolean isBootstrapModels() {
        return bootstrapModels;
    }

    public void setBootstrapModels(boolean bootstrapModels) {
        this.bootstrapModels = bootstrapModels;
    }

    public int getBootstrapRows() {
        return bootstrapRows;
    }

    public void setBootstrapRows(int bootstrapRows) {
        this.bootstrapRows = bootstrapRows;
    }

    public int getBootstrapPolicyContexts() {
        return bootstrapPolicyContexts;
    }

    public void setBootstrapPolicyContexts(int bootstrapPolicyContexts) {
        this.bootstrapPolicyContexts = bootstrapPolicyContexts;
    }

    public boolean isEnableRealTraining() {
        return enableRealTraining;
    }

    public void setEnableRealTraining(boolean enableRealTraining) {
        this.enableRealTraining = enableRealTraining;
    }

    public String getTrainingMongoUri() {
        return trainingMongoUri;
    }

    public void setTrainingMongoUri(String trainingMongoUri) {
        this.trainingMongoUri = trainingMongoUri;
    }

    public String getTrainingMongoDatabase() {
        return trainingMongoDatabase;
    }

    public void setTrainingMongoDatabase(String trainingMongoDatabase) {
        this.trainingMongoDatabase = trainingMongoDatabase;
    }

    public int getMinRealRows() {
        return minRealRows;
    }

    public void setMinRealRows(int minRealRows) {
        this.minRealRows = minRealRows;
    }

    public int getMinRealPolicyRows() {
        return minRealPolicyRows;
    }

    public void setMinRealPolicyRows(int minRealPolicyRows) {
        this.minRealPolicyRows = minRealPolicyRows;
    }

    public int getTrainingLookbackDays() {
        return trainingLookbackDays;
    }

    public void setTrainingLookbackDays(int trainingLookbackDays) {
        this.trainingLookbackDays = trainingLookbackDays;
    }

    public String getModelRegistryFile() {
        return modelRegistryFile;
    }

    public void setModelRegistryFile(String modelRegistryFile) {
        this.modelRegistryFile = modelRegistryFile;
    }

    public double getPromotionMaxRegression() {
        return promotionMaxRegression;
    }

    public void setPromotionMaxRegression(double promotionMaxRegression) {
        this.promotionMaxRegression = promotionMaxRegression;
    }

    public double getMinActionAccuracy() {
        return minActionAccuracy;
    }

    public void setMinActionAccuracy(double minActionAccuracy) {
        this.minActionAccuracy = minActionAccuracy;
    }

    public double getMinActionMacroF1() {
        return minActionMacroF1;
    }

    public void setMinActionMacroF1(double minActionMacroF1) {
        this.minActionMacroF1 = minActionMacroF1;
    }

    public double getMaxActionLogLoss() {
        return maxActionLogLoss;
    }

    public void setMaxActionLogLoss(double maxActionLogLoss) {
        this.maxActionLogLoss = maxActionLogLoss;
    }

    public double getMinDropoffAuc() {
        return minDropoffAuc;
    }

    public void setMinDropoffAuc(double minDropoffAuc) {
        this.minDropoffAuc = minDropoffAuc;
    }

    public double getMaxDropoffBrier() {
        return maxDropoffBrier;
    }

    public void setMaxDropoffBrier(double maxDropoffBrier) {
        this.maxDropoffBrier = maxDropoffBrier;
    }

    public double getMinPolicyR2() {
        return minPolicyR2;
    }

    public void setMinPolicyR2(double minPolicyR2) {
        this.minPolicyR2 = minPolicyR2;
    }

    public double getMaxPolicyRmse() {
        return maxPolicyRmse;
    }

    public void setMaxPolicyRmse(double maxPolicyRmse) {
        this.maxPolicyRmse = maxPolicyRmse;
    }

    public double getMaxSegmentGap() {
        return maxSegmentGap;
    }

    public void setMaxSegmentGap(double maxSegmentGap) {
        this.maxSegmentGap = maxSegmentGap;
    }
}
