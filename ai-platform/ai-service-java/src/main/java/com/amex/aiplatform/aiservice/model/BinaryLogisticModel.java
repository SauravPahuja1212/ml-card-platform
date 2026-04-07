package com.amex.aiplatform.aiservice.model;

import com.amex.aiplatform.aiservice.util.MathUtils;
import java.util.ArrayList;
import java.util.List;

public class BinaryLogisticModel {
    private List<String> featureNames = new ArrayList<>();
    private double[] weights = new double[0];
    private double bias;
    private ModelMetadata metadata = new ModelMetadata();

    public BinaryLogisticModel() {
    }

    public BinaryLogisticModel(List<String> featureNames, double[] weights, double bias, ModelMetadata metadata) {
        this.featureNames = new ArrayList<>(featureNames);
        this.weights = weights.clone();
        this.bias = bias;
        this.metadata = metadata;
    }

    public double[] predictProba(double[] features) {
        double[] aligned = align(features, weights.length);
        double z = MathUtils.dot(weights, aligned) + bias;
        double p1 = MathUtils.sigmoid(z);
        return new double[]{1.0 - p1, p1};
    }

    public int predict(double[] features) {
        return predictProba(features)[1] >= 0.5 ? 1 : 0;
    }

    public static double[] align(double[] raw, int expected) {
        double[] out = new double[expected];
        int n = Math.min(raw.length, expected);
        System.arraycopy(raw, 0, out, 0, n);
        return out;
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
