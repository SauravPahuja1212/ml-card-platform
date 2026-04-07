package com.amex.aiplatform.aiservice.model;

import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.amex.aiplatform.aiservice.config.AppProperties;
import com.amex.aiplatform.aiservice.feature.FeatureBuilder;
import com.amex.aiplatform.aiservice.training.ModelTrainerService;
import com.amex.aiplatform.aiservice.training.SyntheticDataGenerator;
import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class ModelLoaderServiceTest {

    @TempDir
    Path tempDir;

    @Test
    void shouldBootstrapAndLoadModels() {
        AppProperties properties = new AppProperties();
        properties.setModelPath(tempDir.toString());
        properties.setBootstrapModels(true);
        properties.setBootstrapRows(1100);
        properties.setBootstrapPolicyContexts(600);

        FeatureBuilder featureBuilder = new FeatureBuilder();
        ModelSerde serde = new ModelSerde();
        SyntheticDataGenerator generator = new SyntheticDataGenerator(featureBuilder);
        ModelTrainerService trainerService = new ModelTrainerService(generator, serde);

        ModelLoaderService loaderService = new ModelLoaderService(properties, serde, trainerService);
        loaderService.reloadModels();

        assertTrue(loaderService.getRegistry().isModelAvailable());
        assertNotNull(loaderService.getRegistry().getDefaultActionModel());
        assertNotNull(loaderService.getRegistry().getDropoffModel());
        assertNotNull(loaderService.getRegistry().getPolicyModel());
    }
}
