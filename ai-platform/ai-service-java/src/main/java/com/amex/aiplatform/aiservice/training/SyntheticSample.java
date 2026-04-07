package com.amex.aiplatform.aiservice.training;

public record SyntheticSample(double[] features, int actionLabel, int dropOffLabel, double policyReward) {
}
