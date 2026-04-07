package com.amex.aiplatform.aiservice.feature;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

public class FeatureVector {
    private final String featureVersion;
    private final double[] features;
    private final Map<String, Double> featureMap;
    private final Map<String, Double> rawFeatures;
    private final Map<String, Double> derivedFeatures;
    private final FeatureValidation validation;

    public FeatureVector(
        String featureVersion,
        double[] features,
        Map<String, Double> featureMap,
        Map<String, Double> rawFeatures,
        Map<String, Double> derivedFeatures,
        FeatureValidation validation
    ) {
        this.featureVersion = featureVersion;
        this.features = features.clone();
        this.featureMap = new LinkedHashMap<>(featureMap);
        this.rawFeatures = new LinkedHashMap<>(rawFeatures);
        this.derivedFeatures = new LinkedHashMap<>(derivedFeatures);
        this.validation = validation;
    }

    public String getFeatureVersion() {
        return featureVersion;
    }

    public double[] getFeatures() {
        return features.clone();
    }

    public Map<String, Double> getFeatureMap() {
        return Collections.unmodifiableMap(featureMap);
    }

    public Map<String, Double> getRawFeatures() {
        return Collections.unmodifiableMap(rawFeatures);
    }

    public Map<String, Double> getDerivedFeatures() {
        return Collections.unmodifiableMap(derivedFeatures);
    }

    public FeatureValidation getValidation() {
        return validation;
    }
}
