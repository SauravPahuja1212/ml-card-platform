package com.amex.aiplatform.aiservice.model;

import java.util.ArrayList;
import java.util.List;

public class ModelFileArtifact {
    private String type;
    private List<String> featureNames = new ArrayList<>();
    private List<String> classes = new ArrayList<>();
    private double[] weights = new double[0];
    private double[][] weightsMatrix = new double[0][];
    private double bias;
    private double[] biases = new double[0];
    private ModelMetadata metadata = new ModelMetadata();

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public List<String> getFeatureNames() {
        return featureNames;
    }

    public void setFeatureNames(List<String> featureNames) {
        this.featureNames = featureNames;
    }

    public List<String> getClasses() {
        return classes;
    }

    public void setClasses(List<String> classes) {
        this.classes = classes;
    }

    public double[] getWeights() {
        return weights;
    }

    public void setWeights(double[] weights) {
        this.weights = weights;
    }

    public double[][] getWeightsMatrix() {
        return weightsMatrix;
    }

    public void setWeightsMatrix(double[][] weightsMatrix) {
        this.weightsMatrix = weightsMatrix;
    }

    public double getBias() {
        return bias;
    }

    public void setBias(double bias) {
        this.bias = bias;
    }

    public double[] getBiases() {
        return biases;
    }

    public void setBiases(double[] biases) {
        this.biases = biases;
    }

    public ModelMetadata getMetadata() {
        return metadata;
    }

    public void setMetadata(ModelMetadata metadata) {
        this.metadata = metadata;
    }
}
