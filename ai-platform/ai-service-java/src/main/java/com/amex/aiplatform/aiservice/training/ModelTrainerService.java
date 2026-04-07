package com.amex.aiplatform.aiservice.training;

import com.amex.aiplatform.aiservice.feature.FeatureSpec;
import com.amex.aiplatform.aiservice.model.BinaryLogisticModel;
import com.amex.aiplatform.aiservice.model.LinearPolicyModel;
import com.amex.aiplatform.aiservice.model.ModelMetadata;
import com.amex.aiplatform.aiservice.model.ModelSerde;
import com.amex.aiplatform.aiservice.model.OneVsRestActionModel;
import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

@Service
public class ModelTrainerService {

    private static final List<String> ACTION_CLASSES = List.of("intervene", "show_help", "continue");

    private final SyntheticDataGenerator syntheticDataGenerator;
    private final OneVsRestActionTrainer actionTrainer;
    private final BinaryLogisticTrainer binaryTrainer;
    private final LinearRegressionTrainer linearTrainer;
    private final ModelSerde modelSerde;

    public ModelTrainerService(
        SyntheticDataGenerator syntheticDataGenerator,
        ModelSerde modelSerde
    ) {
        this.syntheticDataGenerator = syntheticDataGenerator;
        this.actionTrainer = new OneVsRestActionTrainer();
        this.binaryTrainer = new BinaryLogisticTrainer();
        this.linearTrainer = new LinearRegressionTrainer();
        this.modelSerde = modelSerde;
    }

    public ModelTrainingBundle trainDefaultBundle(int classificationRows, int policyContexts, long seed) {
        List<SyntheticSample> clsRows = syntheticDataGenerator.generateClassificationSamples(classificationRows, seed);

        double[][] x = new double[clsRows.size()][];
        int[] actionY = new int[clsRows.size()];
        int[] dropY = new int[clsRows.size()];
        for (int i = 0; i < clsRows.size(); i++) {
            SyntheticSample row = clsRows.get(i);
            x[i] = row.features();
            actionY[i] = row.actionLabel();
            dropY[i] = row.dropOffLabel();
        }

        ModelMetadata actionMeta = new ModelMetadata();
        actionMeta.setModelVersion("v2.0.0");
        actionMeta.setModelType("action");
        actionMeta.setFeatureVersion(FeatureSpec.FEATURE_VERSION);
        actionMeta.setFeatures(new ArrayList<>(FeatureSpec.FEATURE_NAMES));
        actionMeta.setClasses(new ArrayList<>(ACTION_CLASSES));

        OneVsRestActionModel actionModel = actionTrainer.train(
            x,
            actionY,
            ACTION_CLASSES,
            FeatureSpec.FEATURE_NAMES,
            1200,
            0.06,
            0.0005,
            actionMeta
        );

        ModelMetadata dropMeta = new ModelMetadata();
        dropMeta.setModelVersion("dropoff-v1.1.0");
        dropMeta.setModelType("binary_drop_off");
        dropMeta.setFeatureVersion(FeatureSpec.FEATURE_VERSION);
        dropMeta.setFeatures(new ArrayList<>(FeatureSpec.FEATURE_NAMES));
        dropMeta.setClasses(List.of("completed", "drop_off"));

        BinaryLogisticModel dropModel = binaryTrainer.train(
            x,
            dropY,
            FeatureSpec.FEATURE_NAMES,
            1400,
            0.05,
            0.0008,
            dropMeta
        );

        List<PolicyTrainingRow> policyRows = syntheticDataGenerator.generatePolicyRows(policyContexts, seed + 13);
        double[][] policyX = new double[policyRows.size()][];
        double[] policyY = new double[policyRows.size()];
        for (int i = 0; i < policyRows.size(); i++) {
            policyX[i] = policyRows.get(i).features();
            policyY[i] = policyRows.get(i).reward();
        }

        ModelMetadata policyMeta = new ModelMetadata();
        policyMeta.setModelVersion("policy-v1.0.0");
        policyMeta.setModelType("policy_reward");
        policyMeta.setFeatureVersion(FeatureSpec.FEATURE_VERSION);
        policyMeta.setFeatures(SyntheticDataGenerator.policyFeatureNames());
        policyMeta.setActionSpace(new ArrayList<>(SyntheticDataGenerator.POLICY_ACTIONS));
        policyMeta.setRewardWeights(Map.of("completion", 0.35, "approval_proxy", 0.20, "activation", 0.10));
        policyMeta.setUxPenalty(Map.of(
            "SHOW_TOOLTIP", 0.03,
            "MARK_OPTIONAL", 0.02,
            "SHOW_NUDGE", 0.05,
            "SHOW_CARD_FIT", 0.01,
            "NONE", 0.0
        ));

        LinearPolicyModel policyModel = linearTrainer.train(
            policyX,
            policyY,
            SyntheticDataGenerator.policyFeatureNames(),
            2200,
            0.03,
            0.0005,
            policyMeta
        );

        return new ModelTrainingBundle(actionModel, dropModel, policyModel);
    }

    public void persistBundle(ModelTrainingBundle bundle, Path modelPath) throws IOException {
        modelSerde.writeActionModel(bundle.actionModel(), modelPath.resolve("model_v1.json"));
        modelSerde.writeBinaryModel(bundle.dropoffModel(), modelPath.resolve("dropoff_model_v1.json"));
        modelSerde.writePolicyModel(bundle.policyModel(), modelPath.resolve("policy_model_v1.json"));
    }
}
