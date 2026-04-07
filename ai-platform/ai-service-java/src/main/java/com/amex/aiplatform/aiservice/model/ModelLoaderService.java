package com.amex.aiplatform.aiservice.model;

import com.amex.aiplatform.aiservice.config.AppProperties;
import com.amex.aiplatform.aiservice.training.ModelTrainerService;
import com.amex.aiplatform.aiservice.training.ModelTrainingBundle;
import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

@Service
public class ModelLoaderService {

    private static final Logger LOGGER = LoggerFactory.getLogger(ModelLoaderService.class);

    private static final Pattern DEFAULT_ACTION_PATTERN = Pattern.compile("^model_v(\\d+)\\.json$");
    private static final Pattern POLICY_PATTERN = Pattern.compile("^policy_model_v(\\d+)\\.json$");
    private static final Pattern DROPOFF_PATTERN = Pattern.compile("^dropoff_model_v(\\d+)\\.json$");
    private static final Pattern TENANT_JOURNEY_PATTERN = Pattern.compile("^(?<tenantId>.+?)_(?<journey>.+?)_model\\.json$");

    private final AppProperties appProperties;
    private final ModelSerde modelSerde;
    private final ModelTrainerService modelTrainerService;
    private final ModelRegistry registry = new ModelRegistry();

    public ModelLoaderService(
        AppProperties appProperties,
        ModelSerde modelSerde,
        ModelTrainerService modelTrainerService
    ) {
        this.appProperties = appProperties;
        this.modelSerde = modelSerde;
        this.modelTrainerService = modelTrainerService;
    }

    @PostConstruct
    public void init() {
        reloadModels();
    }

    public synchronized void reloadModels() {
        registry.clear();

        Path modelDir = Path.of(appProperties.getModelPath());
        try {
            Files.createDirectories(modelDir);
        } catch (IOException e) {
            LOGGER.error("Unable to create model directory {}", modelDir, e);
            return;
        }

        List<Path> artifacts = scanJson(modelDir);
        if (artifacts.isEmpty() && appProperties.isBootstrapModels()) {
            bootstrapModelArtifacts(modelDir);
            artifacts = scanJson(modelDir);
        }

        int actionVersion = -1;
        int policyVersion = -1;
        int dropoffVersion = -1;

        for (Path path : artifacts) {
            String filename = path.getFileName().toString();

            try {
                ModelFileArtifact artifact = modelSerde.readArtifact(path);

                Matcher actionMatcher = DEFAULT_ACTION_PATTERN.matcher(filename);
                Matcher policyMatcher = POLICY_PATTERN.matcher(filename);
                Matcher dropoffMatcher = DROPOFF_PATTERN.matcher(filename);
                Matcher tenantJourneyMatcher = TENANT_JOURNEY_PATTERN.matcher(filename);

                if (actionMatcher.matches() && "ovr_action".equals(artifact.getType())) {
                    int version = Integer.parseInt(actionMatcher.group(1));
                    if (version >= actionVersion) {
                        registry.setDefaultActionModel(toActionModel(artifact));
                        actionVersion = version;
                    }
                    continue;
                }

                if (policyMatcher.matches() && "linear_policy".equals(artifact.getType())) {
                    int version = Integer.parseInt(policyMatcher.group(1));
                    if (version >= policyVersion) {
                        registry.setPolicyModel(toPolicyModel(artifact));
                        policyVersion = version;
                    }
                    continue;
                }

                if (dropoffMatcher.matches() && "binary_logistic".equals(artifact.getType())) {
                    int version = Integer.parseInt(dropoffMatcher.group(1));
                    if (version >= dropoffVersion) {
                        registry.setDropoffModel(toDropoffModel(artifact));
                        dropoffVersion = version;
                    }
                    continue;
                }

                if ("model_shadow.json".equals(filename) && "ovr_action".equals(artifact.getType())) {
                    registry.setShadowModel(toActionModel(artifact));
                    continue;
                }

                if (tenantJourneyMatcher.matches() && "ovr_action".equals(artifact.getType())) {
                    String tenantId = tenantJourneyMatcher.group("tenantId");
                    String journey = tenantJourneyMatcher.group("journey");
                    registry.getTenantJourneyModels().put(ModelRegistry.modelKey(tenantId, journey), toActionModel(artifact));
                    continue;
                }

                LOGGER.warn("Skipping unrecognized model artifact file={} type={}", filename, artifact.getType());
            } catch (Exception e) {
                LOGGER.warn("Failed to load model artifact {}", filename, e);
            }
        }

        registry.setModelAvailable(registry.getDefaultActionModel() != null);
        LOGGER.info(
            "Model registry loaded modelAvailable={} tenantModels={} hasDropoff={} hasPolicy={}",
            registry.isModelAvailable(),
            registry.getTenantJourneyModels().size(),
            registry.getDropoffModel() != null,
            registry.getPolicyModel() != null
        );
    }

    public synchronized void retrainAndReload(Integer rows, Integer policyContexts, Long seed) {
        int trainRows = Optional.ofNullable(rows).orElse(appProperties.getBootstrapRows());
        int trainPolicyRows = Optional.ofNullable(policyContexts).orElse(appProperties.getBootstrapPolicyContexts());
        long trainSeed = Optional.ofNullable(seed).orElse(42L);

        Path modelDir = Path.of(appProperties.getModelPath());
        bootstrapModelArtifacts(modelDir, trainRows, trainPolicyRows, trainSeed);
        reloadModels();
    }

    public ModelRegistry getRegistry() {
        return registry;
    }

    public Map<String, Object> registryStats() {
        return Map.of(
            "model_available", registry.isModelAvailable(),
            "registry_size", registry.getTenantJourneyModels().size(),
            "has_dropoff", registry.getDropoffModel() != null,
            "has_policy", registry.getPolicyModel() != null,
            "default_action_version", Optional.ofNullable(registry.getDefaultActionModel())
                .map(v -> v.getMetadata().getModelVersion())
                .orElse(null)
        );
    }

    private void bootstrapModelArtifacts(Path modelDir) {
        bootstrapModelArtifacts(modelDir, appProperties.getBootstrapRows(), appProperties.getBootstrapPolicyContexts(), 42L);
    }

    private void bootstrapModelArtifacts(Path modelDir, int rows, int policyContexts, long seed) {
        try {
            LOGGER.info("Bootstrapping Java models rows={} policyContexts={} path={}", rows, policyContexts, modelDir);
            ModelTrainingBundle bundle = modelTrainerService.trainDefaultBundle(rows, policyContexts, seed);
            modelTrainerService.persistBundle(bundle, modelDir);
        } catch (Exception e) {
            LOGGER.error("Model bootstrap failed", e);
        }
    }

    private List<Path> scanJson(Path modelDir) {
        try (var stream = Files.list(modelDir)) {
            return stream
                .filter(path -> path.getFileName().toString().endsWith(".json"))
                .sorted(Comparator.comparing(path -> path.getFileName().toString()))
                .toList();
        } catch (IOException e) {
            LOGGER.warn("Could not scan model directory {}", modelDir, e);
            return List.of();
        }
    }

    private OneVsRestActionModel toActionModel(ModelFileArtifact artifact) {
        return new OneVsRestActionModel(
            artifact.getFeatureNames(),
            artifact.getClasses(),
            artifact.getWeightsMatrix(),
            artifact.getBiases(),
            artifact.getMetadata()
        );
    }

    private BinaryLogisticModel toDropoffModel(ModelFileArtifact artifact) {
        return new BinaryLogisticModel(
            artifact.getFeatureNames(),
            artifact.getWeights(),
            artifact.getBias(),
            artifact.getMetadata()
        );
    }

    private LinearPolicyModel toPolicyModel(ModelFileArtifact artifact) {
        return new LinearPolicyModel(
            artifact.getFeatureNames(),
            artifact.getWeights(),
            artifact.getBias(),
            artifact.getMetadata()
        );
    }
}
