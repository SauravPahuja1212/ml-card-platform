package com.amex.aiplatform.aiservice.model;

import com.amex.aiplatform.aiservice.util.MathUtils;
import java.util.ArrayList;
import java.util.List;

public class OneVsRestActionModel {
    private List<String> featureNames = new ArrayList<>();
    private List<String> classes = List.of("intervene", "show_help", "continue");
    private double[][] weights = new double[0][];
    private double[] biases = new double[0];
    private ModelMetadata metadata = new ModelMetadata();

    public OneVsRestActionModel() {
    }

    public OneVsRestActionModel(List<String> featureNames, List<String> classes, double[][] weights, double[] biases, ModelMetadata metadata) {
        this.featureNames = new ArrayList<>(featureNames);
        this.classes = new ArrayList<>(classes);
        this.weights = weights;
        this.biases = biases;
        this.metadata = metadata;
    }

    public double[] predictProba(double[] rawFeatures) {
        int classCount = classes.size();
        double[] logits = new double[classCount];

        for (int c = 0; c < classCount; c++) {
            double[] wc = c < weights.length ? weights[c] : new double[0];
            double[] aligned = BinaryLogisticModel.align(rawFeatures, wc.length);
            double z = MathUtils.dot(wc, aligned) + (c < biases.length ? biases[c] : 0.0);
            logits[c] = z;
        }
        return MathUtils.softmax(logits);
    }

    public Prediction predict(double[] features) {
        double[] probs = predictProba(features);
        int idx = 0;
        double best = probs[0];
        for (int i = 1; i < probs.length; i++) {
            if (probs[i] > best) {
                best = probs[i];
                idx = i;
            }
        }
        String label = idx < classes.size() ? classes.get(idx) : "continue";
        return new Prediction(label, best, idx, probs);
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

    public double[][] getWeights() {
        return weights;
    }

    public void setWeights(double[][] weights) {
        this.weights = weights;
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

    public record Prediction(String label, double confidence, int classIndex, double[] probabilities) {
    }
}
