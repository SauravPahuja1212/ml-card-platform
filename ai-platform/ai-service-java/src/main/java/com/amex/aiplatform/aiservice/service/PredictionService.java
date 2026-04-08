package com.amex.aiplatform.aiservice.service;

import com.amex.aiplatform.aiservice.dto.FeatureImpact;
import com.amex.aiplatform.aiservice.dto.PredictRequest;
import com.amex.aiplatform.aiservice.dto.PredictResponse;
import com.amex.aiplatform.aiservice.dto.ShadowPrediction;
import com.amex.aiplatform.aiservice.dto.BehavioralMetrics;
import com.amex.aiplatform.aiservice.feature.FeatureBuilder;
import com.amex.aiplatform.aiservice.feature.FeatureSpec;
import com.amex.aiplatform.aiservice.feature.FeatureVector;
import com.amex.aiplatform.aiservice.model.BinaryLogisticModel;
import com.amex.aiplatform.aiservice.model.LinearPolicyModel;
import com.amex.aiplatform.aiservice.model.ModelLoaderService;
import com.amex.aiplatform.aiservice.model.ModelRegistry;
import com.amex.aiplatform.aiservice.model.OneVsRestActionModel;
import com.amex.aiplatform.aiservice.training.SyntheticDataGenerator;
import com.amex.aiplatform.aiservice.util.MathUtils;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class PredictionService {

    private static final double DROP_OFF_HIGH = 0.7;
    private static final double DROP_OFF_MEDIUM = 0.3;
    private static final double ABANDONMENT_STRONG_RISK = 0.85;

    private static final Map<String, String> ACTION_MESSAGES = Map.of(
        "show_help", "It looks like you might need some assistance. Take your time.",
        "intervene", "We've simplified the form to make it easier for you.",
        "show_nudge", "You're almost done. Keep going for a faster decision.",
        "continue", ""
    );

    private final ModelLoaderService modelLoaderService;
    private final FeatureBuilder featureBuilder;

    public PredictionService(ModelLoaderService modelLoaderService, FeatureBuilder featureBuilder) {
        this.modelLoaderService = modelLoaderService;
        this.featureBuilder = featureBuilder;
    }

    public PredictResponse predict(PredictRequest request) {
        ModelRegistry registry = modelLoaderService.getRegistry();
        if (!registry.isModelAvailable()) {
            throw new ModelUnavailableException("Model not available");
        }

        FeatureVector vector = featureBuilder.build(
            request.getContext(),
            request.getContext() != null ? request.getContext().getField() : null,
            request.getEngineeredFeatures()
        );

        String decisionType = lower(request.getDecisionType());
        if ("policy".equals(decisionType)) {
            return predictPolicy(request, vector, registry);
        }

        return predictAction(request, vector, registry);
    }

    private PredictResponse predictPolicy(PredictRequest request, FeatureVector vector, ModelRegistry registry) {
        LinearPolicyModel policyModel = registry.getPolicyModel();
        if (policyModel == null) {
            throw new ModelUnavailableException("No policy model available for prediction");
        }

        String action = request.getCandidateAction() == null ? "NONE" : request.getCandidateAction();
        String phase = request.getContext() != null ? request.getContext().getPhase() : null;
        double[] policyFeatures = policyFeatures(vector.getFeatures(), phase, action);

        double expectedReward = policyModel.predict(policyFeatures);
        double confidence = MathUtils.clip(expectedReward, 0, 1);
        List<FeatureImpact> topFactors = explainLinear(
            policyModel.getFeatureNames(),
            policyModel.getWeights(),
            BinaryLogisticModel.align(policyFeatures, policyModel.getWeights().length)
        );

        PredictResponse response = new PredictResponse();
        response.setScore(confidence);
        response.setConfidence(confidence);
        response.setAction(action);
        response.setModelVersion(policyModel.getMetadata().getModelVersion());
        response.setMessage("");
        response.setExpectedReward(expectedReward);
        response.setFeatureVersion(request.getFeatureVersion() == null ? FeatureSpec.FEATURE_VERSION : request.getFeatureVersion());
        response.setTopFactors(topFactors);
        return response;
    }

    private PredictResponse predictAction(PredictRequest request, FeatureVector vector, ModelRegistry registry) {
        OneVsRestActionModel actionModel = registry.getActionModel(request.getTenantId(), request.getJourney());
        if (actionModel == null) {
            throw new ModelUnavailableException("No action model available for prediction");
        }

        OneVsRestActionModel.Prediction prediction = actionModel.predict(vector.getFeatures());
        String action = prediction.label();
        double confidence = prediction.confidence();
        String modelVersion = actionModel.getMetadata().getModelVersion();

        Double dropOffRisk = null;
        String dropOffConfidence = null;

        BinaryLogisticModel dropoffModel = registry.getDropoffModel();
        if (dropoffModel != null) {
            double[] probs = dropoffModel.predictProba(vector.getFeatures());
            dropOffRisk = probs.length > 1 ? probs[1] : probs[0];
            dropOffRisk = MathUtils.clip(dropOffRisk, 0, 1);
            if (dropOffRisk >= DROP_OFF_HIGH) {
                dropOffConfidence = "HIGH";
            } else if (dropOffRisk >= DROP_OFF_MEDIUM) {
                dropOffConfidence = "MEDIUM";
            } else {
                dropOffConfidence = "LOW";
            }

            if ("abandonment".equals(lower(request.getDecisionType()))) {
                boolean warmupPhase = isWarmupPhase(request.getContext());
                if (warmupPhase && dropOffRisk < ABANDONMENT_STRONG_RISK) {
                    action = "continue";
                } else if (dropOffRisk >= 0.75) {
                    action = "show_nudge";
                } else if (dropOffRisk >= 0.5) {
                    action = "show_help";
                } else {
                    action = "continue";
                }
                confidence = Math.max(0.5, dropOffRisk);
                modelVersion = dropoffModel.getMetadata().getModelVersion();
            }
        }

        List<FeatureImpact> topFactors = explainMulticlass(
            actionModel,
            vector.getFeatures(),
            prediction.classIndex()
        );

        ShadowPrediction shadowPrediction = null;
        if (Boolean.TRUE.equals(request.getShadowMode()) && registry.getShadowModel() != null) {
            OneVsRestActionModel.Prediction shadow = registry.getShadowModel().predict(vector.getFeatures());
            shadowPrediction = new ShadowPrediction(
                shadow.label(),
                shadow.confidence(),
                registry.getShadowModel().getMetadata().getModelVersion()
            );
        }

        PredictResponse response = new PredictResponse();
        response.setScore(confidence);
        response.setConfidence(confidence);
        response.setAction(action);
        response.setModelVersion(modelVersion);
        response.setMessage(ACTION_MESSAGES.getOrDefault(action, ""));
        response.setDropOffRisk(dropOffRisk);
        response.setDropOffConfidence(dropOffConfidence);
        response.setFeatureVersion(request.getFeatureVersion() == null ? FeatureSpec.FEATURE_VERSION : request.getFeatureVersion());
        response.setTopFactors(topFactors);
        response.setShadow(shadowPrediction);
        return response;
    }

    private double[] policyFeatures(double[] base, String phase, String action) {
        double[] out = new double[base.length + 1 + SyntheticDataGenerator.POLICY_ACTIONS.size()];
        System.arraycopy(base, 0, out, 0, base.length);

        out[base.length] = "pre_form".equalsIgnoreCase(phase == null ? "" : phase) ? 0.0 : 1.0;

        int offset = base.length + 1;
        for (int i = 0; i < SyntheticDataGenerator.POLICY_ACTIONS.size(); i++) {
            out[offset + i] = SyntheticDataGenerator.POLICY_ACTIONS.get(i).equals(action) ? 1.0 : 0.0;
        }
        return out;
    }

    private List<FeatureImpact> explainLinear(List<String> names, double[] weights, double[] features) {
        int size = Math.min(names.size(), Math.min(weights.length, features.length));
        List<Impact> impacts = new ArrayList<>();
        for (int i = 0; i < size; i++) {
            double value = weights[i] * features[i];
            impacts.add(new Impact(names.get(i), value));
        }
        impacts.sort(Comparator.comparingDouble(Impact::abs).reversed());
        return impacts.stream().limit(3).map(impact -> new FeatureImpact(
            impact.name,
            String.format(Locale.US, "%+.3f", impact.value)
        )).toList();
    }

    private List<FeatureImpact> explainMulticlass(OneVsRestActionModel model, double[] features, int classIndex) {
        double[][] allWeights = model.getWeights();
        if (classIndex < 0 || classIndex >= allWeights.length) {
            return List.of();
        }

        double[] weights = allWeights[classIndex];
        double[] aligned = BinaryLogisticModel.align(features, weights.length);
        return explainLinear(model.getFeatureNames(), weights, aligned);
    }

    private String lower(String value) {
        return value == null ? "" : value.toLowerCase(Locale.ROOT);
    }

    private boolean isWarmupPhase(BehavioralMetrics context) {
        if (context == null) return true;
        double sessionAgeMs = value(context.getSessionAgeMs());
        double progressRatio = value(context.getProgressRatio());
        double stepIndex = Math.max(1.0, value(context.getStepIndex()));
        double fieldsTouched = value(context.getFieldsTouched());

        boolean tooEarlyByTime = sessionAgeMs < 12000.0;
        boolean tooEarlyByProgress = progressRatio < 0.25 && stepIndex <= 1.0;
        boolean lowCoverage = fieldsTouched > 0.0 && fieldsTouched < 2.0;
        return tooEarlyByTime || tooEarlyByProgress || lowCoverage;
    }

    private double value(Number n) {
        return n == null ? 0.0 : n.doubleValue();
    }

    private record Impact(String name, double value) {
        double abs() {
            return Math.abs(value);
        }
    }
}
