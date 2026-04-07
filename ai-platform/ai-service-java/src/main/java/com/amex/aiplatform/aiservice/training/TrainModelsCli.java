package com.amex.aiplatform.aiservice.training;

import com.amex.aiplatform.aiservice.feature.FeatureBuilder;
import com.amex.aiplatform.aiservice.model.BinaryLogisticModel;
import com.amex.aiplatform.aiservice.model.ModelSerde;
import com.amex.aiplatform.aiservice.model.OneVsRestActionModel;
import java.nio.file.Path;
import java.util.List;

public final class TrainModelsCli {

    private TrainModelsCli() {
    }

    public static void main(String[] args) throws Exception {
        int rows = intArg(args, "--rows", 2600);
        int policyContexts = intArg(args, "--policy-contexts", 1500);
        long seed = longArg(args, "--seed", 42L);
        String modelPath = strArg(args, "--model-path", "ai-platform/models");

        FeatureBuilder featureBuilder = new FeatureBuilder();
        SyntheticDataGenerator generator = new SyntheticDataGenerator(featureBuilder);
        ModelSerde serde = new ModelSerde();
        ModelTrainerService trainer = new ModelTrainerService(generator, serde);

        ModelTrainingBundle bundle = trainer.trainDefaultBundle(rows, policyContexts, seed);
        trainer.persistBundle(bundle, Path.of(modelPath));

        List<SyntheticSample> evalRows = generator.generateClassificationSamples(600, seed + 99);
        double actionAccuracy = actionAccuracy(bundle.actionModel(), evalRows);
        double dropoffAccuracy = dropoffAccuracy(bundle.dropoffModel(), evalRows);

        List<PolicyTrainingRow> evalPolicyRows = generator.generatePolicyRows(250, seed + 121);
        double policyMae = policyMae(bundle.policyModel(), evalPolicyRows);

        System.out.printf("Action accuracy: %.4f%n", actionAccuracy);
        System.out.printf("Drop-off accuracy: %.4f%n", dropoffAccuracy);
        System.out.printf("Policy MAE: %.4f%n", policyMae);
        System.out.printf("Models saved to: %s%n", modelPath);
    }

    private static double actionAccuracy(OneVsRestActionModel model, List<SyntheticSample> rows) {
        int correct = 0;
        for (SyntheticSample row : rows) {
            if (model.predict(row.features()).classIndex() == row.actionLabel()) {
                correct++;
            }
        }
        return rows.isEmpty() ? 0 : (double) correct / rows.size();
    }

    private static double dropoffAccuracy(BinaryLogisticModel model, List<SyntheticSample> rows) {
        int correct = 0;
        for (SyntheticSample row : rows) {
            if (model.predict(row.features()) == row.dropOffLabel()) {
                correct++;
            }
        }
        return rows.isEmpty() ? 0 : (double) correct / rows.size();
    }

    private static double policyMae(com.amex.aiplatform.aiservice.model.LinearPolicyModel model, List<PolicyTrainingRow> rows) {
        double sum = 0;
        for (PolicyTrainingRow row : rows) {
            sum += Math.abs(model.predict(row.features()) - row.reward());
        }
        return rows.isEmpty() ? 0 : sum / rows.size();
    }

    private static int intArg(String[] args, String key, int fallback) {
        String value = strArg(args, key, null);
        if (value == null) {
            return fallback;
        }
        return Integer.parseInt(value);
    }

    private static long longArg(String[] args, String key, long fallback) {
        String value = strArg(args, key, null);
        if (value == null) {
            return fallback;
        }
        return Long.parseLong(value);
    }

    private static String strArg(String[] args, String key, String fallback) {
        for (int i = 0; i < args.length - 1; i++) {
            if (key.equals(args[i])) {
                return args[i + 1];
            }
        }
        return fallback;
    }
}
