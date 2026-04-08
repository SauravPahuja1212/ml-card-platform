package com.amex.aiplatform.aiservice.training;

import com.amex.aiplatform.aiservice.model.LinearPolicyModel;
import com.amex.aiplatform.aiservice.model.ModelMetadata;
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

        int trainIterations = Math.max(1, iterations);
        double lr = Math.max(1e-8, Math.min(1e-2, learningRate));
        double lambda = Math.max(0.0, l2);
        double[] scale = new double[dims];
        for (int j = 0; j < dims; j++) {
            double maxAbs = 1.0;
            for (int i = 0; i < samples; i++) {
                double v = Math.abs(x[i][j]);
                if (Double.isFinite(v) && v > maxAbs) {
                    maxAbs = v;
                }
            }
            scale[j] = maxAbs;
        }

        for (int iter = 0; iter < trainIterations; iter++) {
            double[] gradW = new double[dims];
            double gradB = 0.0;

            for (int i = 0; i < samples; i++) {
                double prediction = b;
                for (int j = 0; j < dims; j++) {
                    prediction += w[j] * (x[i][j] / scale[j]);
                }
                double err = prediction - y[i];
                if (!Double.isFinite(err)) {
                    continue;
                }
                err = Math.max(-5.0, Math.min(5.0, err));
                gradB += err;
                for (int j = 0; j < dims; j++) {
                    gradW[j] += err * (x[i][j] / scale[j]);
                }
            }

            double invN = 1.0 / samples;
            gradB *= invN;
            for (int j = 0; j < dims; j++) {
                gradW[j] = gradW[j] * invN + lambda * w[j];
            }

            b -= lr * gradB;
            for (int j = 0; j < dims; j++) {
                w[j] -= lr * gradW[j];
                if (!Double.isFinite(w[j])) {
                    w[j] = 0.0;
                }
            }
            if (!Double.isFinite(b)) b = 0.0;
        }

        // Final calibration pass: match residual mean into bias for stability.
        double residualMean = 0.0;
        for (int i = 0; i < samples; i++) {
            double prediction = b;
            for (int j = 0; j < dims; j++) {
                prediction += w[j] * (x[i][j] / scale[j]);
            }
            residualMean += (y[i] - prediction);
        }
        b += residualMean / samples;

        // Re-project coefficients from normalized feature space to raw feature space.
        for (int j = 0; j < dims; j++) {
            w[j] = w[j] / scale[j];
            if (!Double.isFinite(w[j])) {
                w[j] = 0.0;
            }
        }
        if (!Double.isFinite(b)) b = 0.0;

        return new LinearPolicyModel(featureNames, w, b, metadata);
    }
}
