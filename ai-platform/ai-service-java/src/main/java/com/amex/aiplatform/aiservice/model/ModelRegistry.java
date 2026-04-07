package com.amex.aiplatform.aiservice.model;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

public class ModelRegistry {

    private final Map<String, OneVsRestActionModel> tenantJourneyModels = new ConcurrentHashMap<>();
    private OneVsRestActionModel defaultActionModel;
    private OneVsRestActionModel shadowModel;
    private BinaryLogisticModel dropoffModel;
    private LinearPolicyModel policyModel;
    private boolean modelAvailable;

    public Map<String, OneVsRestActionModel> getTenantJourneyModels() {
        return tenantJourneyModels;
    }

    public OneVsRestActionModel getDefaultActionModel() {
        return defaultActionModel;
    }

    public void setDefaultActionModel(OneVsRestActionModel defaultActionModel) {
        this.defaultActionModel = defaultActionModel;
    }

    public OneVsRestActionModel getShadowModel() {
        return shadowModel;
    }

    public void setShadowModel(OneVsRestActionModel shadowModel) {
        this.shadowModel = shadowModel;
    }

    public BinaryLogisticModel getDropoffModel() {
        return dropoffModel;
    }

    public void setDropoffModel(BinaryLogisticModel dropoffModel) {
        this.dropoffModel = dropoffModel;
    }

    public LinearPolicyModel getPolicyModel() {
        return policyModel;
    }

    public void setPolicyModel(LinearPolicyModel policyModel) {
        this.policyModel = policyModel;
    }

    public boolean isModelAvailable() {
        return modelAvailable;
    }

    public void setModelAvailable(boolean modelAvailable) {
        this.modelAvailable = modelAvailable;
    }

    public OneVsRestActionModel getActionModel(String tenantId, String journey) {
        OneVsRestActionModel specific = tenantJourneyModels.get(modelKey(tenantId, journey));
        return specific != null ? specific : defaultActionModel;
    }

    public void clear() {
        tenantJourneyModels.clear();
        defaultActionModel = null;
        shadowModel = null;
        dropoffModel = null;
        policyModel = null;
        modelAvailable = false;
    }

    public static String modelKey(String tenantId, String journey) {
        return (tenantId == null ? "" : tenantId) + "::" + (journey == null ? "" : journey);
    }
}
