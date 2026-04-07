package com.amex.aiplatform.aiservice.training;

import com.amex.aiplatform.aiservice.dto.BehavioralMetrics;
import com.amex.aiplatform.aiservice.feature.FeatureBuilder;
import com.amex.aiplatform.aiservice.feature.FeatureSpec;
import com.amex.aiplatform.aiservice.feature.FeatureVector;
import com.amex.aiplatform.aiservice.util.MathUtils;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;
import org.springframework.stereotype.Component;

@Component
public class SyntheticDataGenerator {

    public static final List<String> POLICY_ACTIONS = List.of(
        "SHOW_TOOLTIP",
        "MARK_OPTIONAL",
        "SHOW_NUDGE",
        "SHOW_CARD_FIT",
        "NONE"
    );

    private final FeatureBuilder featureBuilder;

    public SyntheticDataGenerator(FeatureBuilder featureBuilder) {
        this.featureBuilder = featureBuilder;
    }

    public List<SyntheticSample> generateClassificationSamples(int rows, long seed) {
        Random random = new Random(seed);
        List<SyntheticSample> samples = new ArrayList<>();

        for (int i = 0; i < rows; i++) {
            BehavioralMetrics ctx = sampleContext(random);
            FeatureVector fv = featureBuilder.build(ctx, ctx.getField(), null);

            double friction = frictionScore(ctx);
            double dropoffProbability = MathUtils.clip(
                0.08 + friction * 0.75 + noise(random, 0.08),
                0.01,
                0.98
            );
            int dropOffLabel = random.nextDouble() < dropoffProbability ? 1 : 0;

            int actionLabel;
            double withNoise = friction + noise(random, 0.12);
            if (withNoise >= 0.70) {
                actionLabel = 0; // intervene
            } else if (withNoise >= 0.40) {
                actionLabel = 1; // show_help
            } else {
                actionLabel = 2; // continue
            }

            samples.add(new SyntheticSample(fv.getFeatures(), actionLabel, dropOffLabel, 0.0));
        }

        return samples;
    }

    public List<PolicyTrainingRow> generatePolicyRows(int contexts, long seed) {
        Random random = new Random(seed + 7);
        List<PolicyTrainingRow> rows = new ArrayList<>();

        for (int i = 0; i < contexts; i++) {
            BehavioralMetrics ctx = sampleContext(random);
            FeatureVector fv = featureBuilder.build(ctx, ctx.getField(), null);

            for (String action : POLICY_ACTIONS) {
                double[] policyFeatures = toPolicyFeatures(fv.getFeatures(), ctx.getPhase(), action);
                double reward = simulateReward(ctx, action, random);
                rows.add(new PolicyTrainingRow(policyFeatures, reward));
            }
        }

        return rows;
    }

    public static List<String> policyFeatureNames() {
        List<String> names = new ArrayList<>(FeatureSpec.FEATURE_NAMES);
        names.add("phase_code_policy");
        for (String action : POLICY_ACTIONS) {
            names.add("action_" + action);
        }
        return names;
    }

    private BehavioralMetrics sampleContext(Random random) {
        String persona = pickPersona(random);
        BehavioralMetrics ctx = new BehavioralMetrics();

        boolean preForm = random.nextDouble() < 0.25;
        String phase = preForm ? "pre_form" : "in_form";
        ctx.setPhase(phase);

        if ("careful_user".equals(persona)) {
            ctx.setTimeSpent(sampleNormal(random, preForm ? 2800 : 5400, preForm ? 900 : 1800, 200, 42000));
            ctx.setKeystrokes(sampleNormal(random, preForm ? 2 : 18, preForm ? 1 : 5, 0, 220));
            ctx.setBackspaces(sampleNormal(random, preForm ? 1 : 3, 1.2, 0, 70));
            ctx.setErrors(sampleNormal(random, 0.7, 0.5, 0, 8));
            ctx.setFocusCount(sampleNormal(random, 2.2, 1.1, 1, 20));
        } else if ("confused_user".equals(persona)) {
            ctx.setTimeSpent(sampleNormal(random, preForm ? 4200 : 14000, preForm ? 1100 : 3400, 300, 60000));
            ctx.setKeystrokes(sampleNormal(random, preForm ? 2 : 14, preForm ? 1.5 : 4, 0, 220));
            ctx.setBackspaces(sampleNormal(random, preForm ? 2 : 9, 2.5, 0, 90));
            ctx.setErrors(sampleNormal(random, 2.2, 1.0, 0, 15));
            ctx.setFocusCount(sampleNormal(random, 4.8, 1.8, 1, 24));
        } else if ("fast_user".equals(persona)) {
            ctx.setTimeSpent(sampleNormal(random, preForm ? 900 : 2600, preForm ? 500 : 900, 120, 22000));
            ctx.setKeystrokes(sampleNormal(random, preForm ? 3 : 20, preForm ? 1.5 : 6, 0, 220));
            ctx.setBackspaces(sampleNormal(random, preForm ? 0.7 : 2.0, 1.0, 0, 40));
            ctx.setErrors(sampleNormal(random, 0.3, 0.4, 0, 5));
            ctx.setFocusCount(sampleNormal(random, 1.8, 0.8, 1, 12));
        } else {
            ctx.setTimeSpent(sampleNormal(random, preForm ? 5000 : 16000, preForm ? 1300 : 4200, 300, 70000));
            ctx.setKeystrokes(sampleNormal(random, preForm ? 1.5 : 12, preForm ? 1 : 4, 0, 220));
            ctx.setBackspaces(sampleNormal(random, preForm ? 3 : 12, 3, 0, 120));
            ctx.setErrors(sampleNormal(random, 3.0, 1.3, 0, 18));
            ctx.setFocusCount(sampleNormal(random, 5.8, 2.1, 1, 28));
        }

        ctx.setStepIndex(preForm ? 1.0 : sampleInt(random, 1, 4));
        double progress = preForm ? 0.0 : MathUtils.clip((ctx.getStepIndex() - 1.0) / 3.0 + noise(random, 0.18), 0, 1);
        ctx.setProgressRatio(progress);
        ctx.setSessionAgeMs(Math.max(ctx.getTimeSpent(), ctx.getTimeSpent() + sampleNormal(random, 6000, 3000, 500, 60000)));
        ctx.setFieldsTouched(Math.max(1.0, progress * 7.0));
        ctx.setConsecutiveValidInputs(Math.max(0.0, ctx.getKeystrokes() - ctx.getBackspaces() - ctx.getErrors()));
        ctx.setField(pickField(random));
        ctx.setActiveField(ctx.getField());

        return ctx;
    }

    private double[] toPolicyFeatures(double[] baseFeatures, String phase, String action) {
        double[] out = new double[baseFeatures.length + 1 + POLICY_ACTIONS.size()];
        System.arraycopy(baseFeatures, 0, out, 0, baseFeatures.length);
        out[baseFeatures.length] = "pre_form".equalsIgnoreCase(phase) ? 0.0 : 1.0;

        int offset = baseFeatures.length + 1;
        for (int i = 0; i < POLICY_ACTIONS.size(); i++) {
            out[offset + i] = POLICY_ACTIONS.get(i).equals(action) ? 1.0 : 0.0;
        }
        return out;
    }

    private double simulateReward(BehavioralMetrics ctx, String action, Random random) {
        double friction = frictionScore(ctx);
        double progress = MathUtils.clip(value(ctx.getProgressRatio()), 0, 1);
        boolean preForm = "pre_form".equalsIgnoreCase(ctx.getPhase());

        double completion = MathUtils.clip(0.80 - 0.55 * friction + 0.20 * progress + actionDelta(action, preForm, friction, progress), 0, 1);
        completion = MathUtils.clip(completion + noise(random, 0.04), 0, 1);

        double approvalProxy = MathUtils.clip(0.65 * completion + 0.30 * (1.0 - Math.min(1.0, value(ctx.getErrors()) / 6.0)) + noise(random, 0.03), 0, 1);
        double activation = MathUtils.clip(0.55 * completion + 0.35 * approvalProxy + noise(random, 0.03), 0, 1);

        Map<String, Double> uxPenalty = Map.of(
            "SHOW_TOOLTIP", 0.03,
            "MARK_OPTIONAL", 0.02,
            "SHOW_NUDGE", 0.05,
            "SHOW_CARD_FIT", 0.01,
            "NONE", 0.0
        );

        double reward = 0.35 * completion + 0.20 * approvalProxy + 0.10 * activation - uxPenalty.getOrDefault(action, 0.0);
        return MathUtils.clip(reward, -0.2, 1.0);
    }

    private double actionDelta(String action, boolean preForm, double friction, double progress) {
        return switch (action) {
            case "SHOW_TOOLTIP" -> friction > 0.45 ? 0.08 : -0.01;
            case "MARK_OPTIONAL" -> friction > 0.55 ? 0.07 : -0.02;
            case "SHOW_NUDGE" -> progress > 0.45 ? 0.06 : -0.03;
            case "SHOW_CARD_FIT" -> preForm ? 0.10 : -0.08;
            default -> 0.0;
        };
    }

    private double frictionScore(BehavioralMetrics ctx) {
        double time = MathUtils.clip(value(ctx.getTimeSpent()) / 28000.0, 0, 1.5);
        double key = Math.max(1.0, value(ctx.getKeystrokes()));
        double errorRatio = MathUtils.clip(value(ctx.getBackspaces()) / key, 0, 2);
        double errors = MathUtils.clip(value(ctx.getErrors()) / 8.0, 0, 2);
        return MathUtils.clip(0.45 * time + 0.35 * errorRatio + 0.20 * errors, 0, 1.2);
    }

    private String pickPersona(Random random) {
        double r = random.nextDouble();
        if (r < 0.30) {
            return "careful_user";
        }
        if (r < 0.58) {
            return "confused_user";
        }
        if (r < 0.80) {
            return "fast_user";
        }
        return "frustrated_user";
    }

    private String pickField(Random random) {
        List<String> fields = List.of("firstName", "email", "annualIncome", "phone", "identityNumber");
        return fields.get(random.nextInt(fields.size()));
    }

    private double value(Number number) {
        return number == null ? 0.0 : number.doubleValue();
    }

    private double sampleNormal(Random random, double mean, double std, double min, double max) {
        double value = mean + random.nextGaussian() * std;
        return MathUtils.clip(value, min, max);
    }

    private double sampleInt(Random random, int minInclusive, int maxInclusive) {
        return minInclusive + random.nextInt(maxInclusive - minInclusive + 1);
    }

    private double noise(Random random, double scale) {
        return random.nextGaussian() * scale;
    }
}
