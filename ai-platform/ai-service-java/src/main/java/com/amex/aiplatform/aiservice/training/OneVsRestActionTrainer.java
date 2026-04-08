package com.amex.aiplatform.aiservice.training;

import com.amex.aiplatform.aiservice.model.ModelMetadata;
import com.amex.aiplatform.aiservice.model.OneVsRestActionModel;
import java.util.List;
import smile.classification.LogisticRegression;

public class OneVsRestActionTrainer {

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
        int samples = x.length;

        if (samples == 0 || dims == 0 || classCount == 0) {
            return new OneVsRestActionModel(featureNames, classes, weights, biases, metadata);
        }

        int[] y = new int[samples];
        int seenClasses = 0;
        boolean[] seen = new boolean[classCount];
        for (int i = 0; i < samples; i++) {
            int label = labels[i];
            if (label < 0 || label >= classCount) {
                label = classCount - 1;
            }
            y[i] = label;
            if (!seen[label]) {
                seen[label] = true;
                seenClasses += 1;
            }
        }

        if (seenClasses <= 1) {
            int constantClass = y[0];
            biases[constantClass] = 8.0;
            return new OneVsRestActionModel(featureNames, classes, weights, biases, metadata);
        }

        LogisticRegression.Multinomial model = LogisticRegression.multinomial(
            x,
            y,
            Math.max(1e-8, l2),
            Math.max(1e-4, learningRate),
            Math.max(200, iterations)
        );

        double[][] coefficients = model.coefficients();
        int smileRows = Math.min(coefficients.length, classCount - 1);
        for (int c = 0; c < smileRows; c++) {
            double[] row = coefficients[c];
            int copyLen = Math.min(dims, row.length - 1);
            if (copyLen > 0) {
                System.arraycopy(row, 0, weights[c], 0, copyLen);
            }
            if (row.length > dims) {
                biases[c] = row[dims];
            }
        }

        return new OneVsRestActionModel(featureNames, classes, weights, biases, metadata);
    }
}
