package com.amex.aiplatform.aiservice.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import com.amex.aiplatform.aiservice.config.AppProperties;
import com.amex.aiplatform.aiservice.dto.BehavioralMetrics;
import com.amex.aiplatform.aiservice.dto.PredictRequest;
import com.amex.aiplatform.aiservice.dto.PredictResponse;
import com.amex.aiplatform.aiservice.feature.FeatureBuilder;
import com.amex.aiplatform.aiservice.model.ModelLoaderService;
import com.amex.aiplatform.aiservice.model.ModelSerde;
import com.amex.aiplatform.aiservice.training.ModelTrainerService;
import com.amex.aiplatform.aiservice.training.SyntheticDataGenerator;
import java.nio.file.Path;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class PredictionServiceTest {

    @TempDir
    Path tempDir;

    private PredictionService predictionService;

    @BeforeEach
    void setUp() {
        FeatureBuilder featureBuilder = new FeatureBuilder();
        ModelSerde serde = new ModelSerde();
        SyntheticDataGenerator generator = new SyntheticDataGenerator(featureBuilder);
        ModelTrainerService trainerService = new ModelTrainerService(generator, serde);

        AppProperties properties = new AppProperties();
        properties.setModelPath(tempDir.toString());
        properties.setBootstrapModels(true);
        properties.setBootstrapRows(1200);
        properties.setBootstrapPolicyContexts(700);

        ModelLoaderService loaderService = new ModelLoaderService(properties, serde, trainerService);
        loaderService.reloadModels();

        predictionService = new PredictionService(loaderService, featureBuilder);
    }

    @Test
    void shouldReturnStandardPrediction() {
        PredictRequest request = baseRequest();
        PredictResponse response = predictionService.predict(request);

        assertNotNull(response.getAction());
        assertNotNull(response.getModelVersion());
        assertNotNull(response.getConfidence());
        assertNotNull(response.getTopFactors());
    }

    @Test
    void shouldRouteAbandonmentViaDropoffRisk() {
        PredictRequest request = baseRequest();
        request.setDecisionType("abandonment");

        PredictResponse response = predictionService.predict(request);

        assertNotNull(response.getDropOffRisk());
        assertNotNull(response.getDropOffConfidence());
        assertNotNull(response.getAction());
    }

    @Test
    void shouldScorePolicyCandidateAction() {
        PredictRequest request = baseRequest();
        request.setDecisionType("policy");
        request.setCandidateAction("SHOW_NUDGE");

        PredictResponse response = predictionService.predict(request);

        assertEquals("SHOW_NUDGE", response.getAction());
        assertNotNull(response.getExpectedReward());
        assertNotNull(response.getTopFactors());
    }

    @Test
    void shouldAvoidEarlyAggressiveAbandonmentNudge() {
        PredictRequest request = baseRequest();
        request.setDecisionType("abandonment");
        request.getContext().setSessionAgeMs(6000.0);
        request.getContext().setProgressRatio(0.05);
        request.getContext().setStepIndex(1.0);
        request.getContext().setFieldsTouched(1.0);
        request.getContext().setTimeSpent(18000.0);
        request.getContext().setBackspaces(14.0);
        request.getContext().setErrors(4.0);

        PredictResponse response = predictionService.predict(request);

        assertNotNull(response.getDropOffRisk());
        if (response.getDropOffRisk() < 0.85) {
            assertNotEquals("show_nudge", response.getAction());
        }
    }

    @Test
    void shouldThrowWhenModelUnavailable() {
        FeatureBuilder featureBuilder = new FeatureBuilder();
        ModelSerde serde = new ModelSerde();
        SyntheticDataGenerator generator = new SyntheticDataGenerator(featureBuilder);
        ModelTrainerService trainerService = new ModelTrainerService(generator, serde);

        AppProperties properties = new AppProperties();
        properties.setModelPath(tempDir.resolve("empty").toString());
        properties.setBootstrapModels(false);

        ModelLoaderService loaderService = new ModelLoaderService(properties, serde, trainerService);
        loaderService.reloadModels();

        PredictionService noModelService = new PredictionService(loaderService, featureBuilder);
        assertThrows(ModelUnavailableException.class, () -> noModelService.predict(baseRequest()));
    }

    private PredictRequest baseRequest() {
        PredictRequest request = new PredictRequest();
        request.setTenantId("tenant-uk");
        request.setJourney("card-application");

        BehavioralMetrics ctx = new BehavioralMetrics();
        ctx.setTimeSpent(9000.0);
        ctx.setKeystrokes(14.0);
        ctx.setBackspaces(5.0);
        ctx.setFocusCount(4.0);
        ctx.setErrors(1.0);
        ctx.setProgressRatio(0.5);
        ctx.setStepIndex(2.0);
        ctx.setSessionAgeMs(18000.0);
        ctx.setConsecutiveValidInputs(8.0);
        ctx.setPhase("in_form");
        ctx.setField("annualIncome");

        request.setContext(ctx);
        return request;
    }
}
