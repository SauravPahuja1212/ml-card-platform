package com.amex.aiplatform.aiservice.training;

import static org.junit.jupiter.api.Assertions.assertTrue;

import com.amex.aiplatform.aiservice.feature.FeatureBuilder;
import com.amex.aiplatform.aiservice.model.ModelSerde;
import java.nio.file.Files;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class ModelTrainerServiceTest {

    @TempDir
    Path tempDir;

    @Test
    void shouldTrainAndPersistAllModelArtifacts() throws Exception {
        FeatureBuilder featureBuilder = new FeatureBuilder();
        SyntheticDataGenerator generator = new SyntheticDataGenerator(featureBuilder);
        ModelSerde serde = new ModelSerde();
        ModelTrainerService trainerService = new ModelTrainerService(generator, serde);

        ModelTrainingBundle bundle = trainerService.trainDefaultBundle(1200, 700, 42L);
        trainerService.persistBundle(bundle, tempDir);

        assertTrue(Files.exists(tempDir.resolve("model_v1.json")));
        assertTrue(Files.exists(tempDir.resolve("dropoff_model_v1.json")));
        assertTrue(Files.exists(tempDir.resolve("policy_model_v1.json")));
        assertTrue(bundle.actionModel().getWeights().length > 0);
        assertTrue(bundle.dropoffModel().getWeights().length > 0);
        assertTrue(bundle.policyModel().getWeights().length > 0);
    }
}
