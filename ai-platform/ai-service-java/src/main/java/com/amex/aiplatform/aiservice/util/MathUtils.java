package com.amex.aiplatform.aiservice.util;

import java.util.Arrays;

public final class MathUtils {

    private MathUtils() {
    }

    public static double clip(double value, double low, double high) {
        return Math.max(low, Math.min(high, value));
    }

    public static double safeDivide(double numerator, double denominator) {
        if (Math.abs(denominator) < 1e-9) {
            return numerator;
        }
        return numerator / denominator;
    }

    public static double sigmoid(double x) {
        if (x >= 0) {
            double z = Math.exp(-x);
            return 1.0 / (1.0 + z);
        }
        double z = Math.exp(x);
        return z / (1.0 + z);
    }

    public static double dot(double[] a, double[] b) {
        int n = Math.min(a.length, b.length);
        double s = 0.0;
        for (int i = 0; i < n; i++) {
            s += a[i] * b[i];
        }
        return s;
    }

    public static double[] softmax(double[] logits) {
        double max = Arrays.stream(logits).max().orElse(0.0);
        double[] exps = new double[logits.length];
        double sum = 0.0;
        for (int i = 0; i < logits.length; i++) {
            exps[i] = Math.exp(logits[i] - max);
            sum += exps[i];
        }
        if (sum <= 0) {
            Arrays.fill(exps, 1.0 / Math.max(1, logits.length));
            return exps;
        }
        for (int i = 0; i < exps.length; i++) {
            exps[i] /= sum;
        }
        return exps;
    }
}
