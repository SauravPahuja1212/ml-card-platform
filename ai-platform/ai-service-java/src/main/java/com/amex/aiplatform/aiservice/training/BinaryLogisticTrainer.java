package com.amex.aiplatform.aiservice.training;

import com.amex.aiplatform.aiservice.model.BinaryLogisticModel;
import com.amex.aiplatform.aiservice.model.ModelMetadata;
import com.amex.aiplatform.aiservice.util.MathUtils;
import java.util.List;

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

        for (int iter = 0; iter < iterations; iter++) {
            double[] gradW = new double[dims];
            double gradB = 0.0;

            for (int i = 0; i < samples; i++) {
                double[] xi = x[i];
                double yi = y[i];
                double z = MathUtils.dot(w, xi) + b;
                double p = MathUtils.sigmoid(z);
                double error = p - yi;

                for (int j = 0; j < dims; j++) {
                    gradW[j] += error * xi[j];
                }
                gradB += error;
            }

            for (int j = 0; j < dims; j++) {
                gradW[j] = (gradW[j] / samples) + l2 * w[j];
                w[j] -= learningRate * gradW[j];
            }
            gradB /= samples;
            b -= learningRate * gradB;
        }

        return new BinaryLogisticModel(featureNames, w, b, metadata);
    }
}
