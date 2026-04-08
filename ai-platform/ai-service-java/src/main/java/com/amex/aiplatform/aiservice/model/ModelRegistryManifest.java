package com.amex.aiplatform.aiservice.model;

import java.util.LinkedHashMap;
import java.util.Map;

public class ModelRegistryManifest {

    private FamilyEntry action = new FamilyEntry();
    private FamilyEntry dropoff = new FamilyEntry();
    private FamilyEntry policy = new FamilyEntry();
    private String updatedAt;

    public FamilyEntry getAction() {
        return action;
    }

    public void setAction(FamilyEntry action) {
        this.action = action;
    }

    public FamilyEntry getDropoff() {
        return dropoff;
    }

    public void setDropoff(FamilyEntry dropoff) {
        this.dropoff = dropoff;
    }

    public FamilyEntry getPolicy() {
        return policy;
    }

    public void setPolicy(FamilyEntry policy) {
        this.policy = policy;
    }

    public String getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(String updatedAt) {
        this.updatedAt = updatedAt;
    }

    public static class FamilyEntry {
        private String champion;
        private String challenger;
        private String previousChampion;
        private Boolean lastGatePassed;
        private String lastGateReason;
        private String lastGateAt;
        private Map<String, String> gateChecks = new LinkedHashMap<>();

        public String getChampion() {
            return champion;
        }

        public void setChampion(String champion) {
            this.champion = champion;
        }

        public String getChallenger() {
            return challenger;
        }

        public void setChallenger(String challenger) {
            this.challenger = challenger;
        }

        public String getPreviousChampion() {
            return previousChampion;
        }

        public void setPreviousChampion(String previousChampion) {
            this.previousChampion = previousChampion;
        }

        public Boolean getLastGatePassed() {
            return lastGatePassed;
        }

        public void setLastGatePassed(Boolean lastGatePassed) {
            this.lastGatePassed = lastGatePassed;
        }

        public String getLastGateReason() {
            return lastGateReason;
        }

        public void setLastGateReason(String lastGateReason) {
            this.lastGateReason = lastGateReason;
        }

        public String getLastGateAt() {
            return lastGateAt;
        }

        public void setLastGateAt(String lastGateAt) {
            this.lastGateAt = lastGateAt;
        }

        public Map<String, String> getGateChecks() {
            return gateChecks;
        }

        public void setGateChecks(Map<String, String> gateChecks) {
            this.gateChecks = gateChecks;
        }
    }
}
