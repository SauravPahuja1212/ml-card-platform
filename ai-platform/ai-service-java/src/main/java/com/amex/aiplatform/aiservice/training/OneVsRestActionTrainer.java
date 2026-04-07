package com.amex.aiplatform.aiservice.training;

import com.amex.aiplatform.aiservice.model.BinaryLogisticModel;
import com.amex.aiplatform.aiservice.model.ModelMetadata;
import com.amex.aiplatform.aiservice.model.OneVsRestActionModel;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class OneVsRestActionTrainer {

    private final BinaryLogisticTrainer binaryTrainer = new BinaryLogisticTrainer();

    public OneVsRestActionModel train(
        double[][] x,
        int[] labels,
        List<String> classes,
        List<String> featureNames,
        int iterations,
        double learningRate,
        double l2,
        ModelMetadata metadata
    ) {
        int classCount = classes.size();
        int dims = x.length == 0 ? 0 : x[0].length;
        double[][] weights = new double[classCount][dims];
        double[] biases = new double[classCount];

        for (int c = 0; c < classCount; c++) {
            int[] y = new int[labels.length];
            for (int i = 0; i < labels.length; i++) {
                y[i] = labels[i] == c ? 1 : 0;
            }
            ModelMetadata classMetadata = new ModelMetadata();
            classMetadata.setModelVersion(metadata.getModelVersion());
            classMetadata.setModelType("ovr_component");
            classMetadata.setFeatureVersion(metadata.getFeatureVersion());
            classMetadata.setFeatures(new ArrayList<>(featureNames));

            BinaryLogisticModel bin = binaryTrainer.train(
                x,
                y,
                featureNames,
                iterations,
                learningRate,
                l2,
                classMetadata
            );
            weights[c] = Arrays.copyOf(bin.getWeights(), dims);
            biases[c] = bin.getBias();
        }

        return new OneVsRestActionModel(featureNames, classes, weights, biases, metadata);
    }
}
