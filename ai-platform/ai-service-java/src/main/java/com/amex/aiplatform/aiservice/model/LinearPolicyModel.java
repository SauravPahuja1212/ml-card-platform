package com.amex.aiplatform.aiservice.model;

import com.amex.aiplatform.aiservice.util.MathUtils;
import java.util.ArrayList;
import java.util.List;

public class LinearPolicyModel {
    private List<String> featureNames = new ArrayList<>();
    private double[] weights = new double[0];
    private double bias;
    private ModelMetadata metadata = new ModelMetadata();

    public LinearPolicyModel() {
    }

    public LinearPolicyModel(List<String> featureNames, double[] weights, double bias, ModelMetadata metadata) {
        this.featureNames = new ArrayList<>(featureNames);
        this.weights = weights.clone();
        this.bias = bias;
        this.metadata = metadata;
    }

    public double predict(double[] features) {
        double[] aligned = BinaryLogisticModel.align(features, weights.length);
        return MathUtils.dot(weights, aligned) + bias;
    }

    public List<String> getFeatureNames() {
        return featureNames;
    }

    public void setFeatureNames(List<String> featureNames) {
        this.featureNames = featureNames;
    }

    public double[] getWeights() {
        return weights;
    }

    public void setWeights(double[] weights) {
        this.weights = weights;
    }

    public double getBias() {
        return bias;
    }

    public void setBias(double bias) {
        this.bias = bias;
    }

    public ModelMetadata getMetadata() {
        return metadata;
    }

    public void setMetadata(ModelMetadata metadata) {
        this.metadata = metadata;
    }
}
