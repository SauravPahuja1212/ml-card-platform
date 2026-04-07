package com.amex.aiplatform.aiservice.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private String modelPath = "/models";
    private String modelReloadKey = "";
    private boolean bootstrapModels = true;
    private int bootstrapRows = 2400;
    private int bootstrapPolicyContexts = 1400;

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
}
