package com.amex.aiplatform.aiservice.training;

import com.amex.aiplatform.aiservice.model.LinearPolicyModel;
import com.amex.aiplatform.aiservice.model.ModelMetadata;
import com.amex.aiplatform.aiservice.util.MathUtils;
import java.util.List;

public class LinearRegressionTrainer {

    public LinearPolicyModel train(
        double[][] x,
        double[] y,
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
            return new LinearPolicyModel(featureNames, w, b, metadata);
        }

        for (int iter = 0; iter < iterations; iter++) {
            double[] gradW = new double[dims];
            double gradB = 0.0;

            for (int i = 0; i < samples; i++) {
                double pred = MathUtils.dot(w, x[i]) + b;
                double err = pred - y[i];
                for (int j = 0; j < dims; j++) {
                    gradW[j] += err * x[i][j];
                }
                gradB += err;
            }

            for (int j = 0; j < dims; j++) {
                gradW[j] = (gradW[j] / samples) + l2 * w[j];
                w[j] -= learningRate * gradW[j];
            }
            gradB /= samples;
            b -= learningRate * gradB;
        }

        return new LinearPolicyModel(featureNames, w, b, metadata);
    }
}
