package com.amex.aiplatform.aiservice.training;

import com.amex.aiplatform.aiservice.model.BinaryLogisticModel;
import com.amex.aiplatform.aiservice.model.ModelMetadata;
import java.util.List;
import smile.classification.LogisticRegression;

public class BinaryLogisticTrainer {

    public BinaryLogisticModel train(
        double[][] x,
        int[] y,
        List<String> featureNames,
        int iterations,
        double learningRate,
        double l2,
        ModelMetadata metadata
    ) {
        int samples = x.length;
        int dims = samples == 0 ? 0 : x[0].length;
        double[] w = new double[dims];
        double b = 0.0;

        if (samples == 0 || dims == 0) {
            return new BinaryLogisticModel(featureNames, w, b, metadata);
        }

        int positives = 0;
        for (int label : y) {
            if (label == 1) positives += 1;
        }
        if (positives == 0 || positives == samples) {
            // Degenerate labels: emit a constant-probability model instead of failing fit.
            double p = Math.min(0.999, Math.max(0.001, positives / (double) samples));
            b = Math.log(p / (1.0 - p));
            return new BinaryLogisticModel(featureNames, w, b, metadata);
        }

        LogisticRegression.Binomial model = LogisticRegression.binomial(
            x,
            y,
            Math.max(1e-8, l2),
            Math.max(1e-4, learningRate),
            Math.max(200, iterations)
        );

        double[] coefficients = model.coefficients();
        if (coefficients.length >= dims + 1) {
            System.arraycopy(coefficients, 0, w, 0, dims);
            b = coefficients[dims];
        } else if (coefficients.length == dims) {
            System.arraycopy(coefficients, 0, w, 0, dims);
        }

        return new BinaryLogisticModel(featureNames, w, b, metadata);
    }
}
