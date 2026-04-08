package com.amex.aiplatform.aiservice.model;

import com.amex.aiplatform.aiservice.config.AppProperties;
import com.amex.aiplatform.aiservice.training.ModelTrainerService;
import com.amex.aiplatform.aiservice.training.ModelTrainingBundle;
import jakarta.annotation.PostConstruct;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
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

    private ModelRegistryManifest manifest = new ModelRegistryManifest();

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

        manifest = loadManifest(modelDir);

        int actionVersion = -1;
        int policyVersion = -1;
        int dropoffVersion = -1;
        String fallbackActionFile = null;
        String fallbackPolicyFile = null;
        String fallbackDropoffFile = null;

        Map<String, OneVsRestActionModel> actionModelsByFile = new LinkedHashMap<>();
        Map<String, BinaryLogisticModel> dropoffModelsByFile = new LinkedHashMap<>();
        Map<String, LinearPolicyModel> policyModelsByFile = new LinkedHashMap<>();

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
                    actionModelsByFile.put(filename, toActionModel(artifact));
                    if (version >= actionVersion) {
                        actionVersion = version;
                        fallbackActionFile = filename;
                    }
                    continue;
                }

                if (policyMatcher.matches() && "linear_policy".equals(artifact.getType())) {
                    int version = Integer.parseInt(policyMatcher.group(1));
                    policyModelsByFile.put(filename, toPolicyModel(artifact));
                    if (version >= policyVersion) {
                        policyVersion = version;
                        fallbackPolicyFile = filename;
                    }
                    continue;
                }

                if (dropoffMatcher.matches() && "binary_logistic".equals(artifact.getType())) {
                    int version = Integer.parseInt(dropoffMatcher.group(1));
                    dropoffModelsByFile.put(filename, toDropoffModel(artifact));
                    if (version >= dropoffVersion) {
                        dropoffVersion = version;
                        fallbackDropoffFile = filename;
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

        if (manifest.getAction() == null) manifest.setAction(new ModelRegistryManifest.FamilyEntry());
        if (manifest.getDropoff() == null) manifest.setDropoff(new ModelRegistryManifest.FamilyEntry());
        if (manifest.getPolicy() == null) manifest.setPolicy(new ModelRegistryManifest.FamilyEntry());

        if (isBlank(manifest.getAction().getChampion()) && fallbackActionFile != null) {
            manifest.getAction().setChampion(fallbackActionFile);
        }
        if (isBlank(manifest.getDropoff().getChampion()) && fallbackDropoffFile != null) {
            manifest.getDropoff().setChampion(fallbackDropoffFile);
        }
        if (isBlank(manifest.getPolicy().getChampion()) && fallbackPolicyFile != null) {
            manifest.getPolicy().setChampion(fallbackPolicyFile);
        }

        String actionChampionFile = firstAvailable(actionModelsByFile, manifest.getAction().getChampion(), fallbackActionFile);
        String dropoffChampionFile = firstAvailable(dropoffModelsByFile, manifest.getDropoff().getChampion(), fallbackDropoffFile);
        String policyChampionFile = firstAvailable(policyModelsByFile, manifest.getPolicy().getChampion(), fallbackPolicyFile);

        registry.setDefaultActionModel(actionChampionFile == null ? null : actionModelsByFile.get(actionChampionFile));
        registry.setDropoffModel(dropoffChampionFile == null ? null : dropoffModelsByFile.get(dropoffChampionFile));
        registry.setPolicyModel(policyChampionFile == null ? null : policyModelsByFile.get(policyChampionFile));

        String actionChallengerFile = manifest.getAction().getChallenger();
        if (!isBlank(actionChallengerFile) && actionModelsByFile.containsKey(actionChallengerFile)) {
            registry.setShadowModel(actionModelsByFile.get(actionChallengerFile));
        }

        manifest.setUpdatedAt(Instant.now().toString());
        persistManifest(modelDir, manifest);

        registry.setModelAvailable(registry.getDefaultActionModel() != null);
        LOGGER.info(
            "Model registry loaded modelAvailable={} tenantModels={} hasDropoff={} hasPolicy={} actionChampion={} actionChallenger={}",
            registry.isModelAvailable(),
            registry.getTenantJourneyModels().size(),
            registry.getDropoffModel() != null,
            registry.getPolicyModel() != null,
            manifest.getAction().getChampion(),
            manifest.getAction().getChallenger()
        );
    }

    public synchronized Map<String, Object> retrainAndReload(Integer rows, Integer policyContexts, Long seed) {
        return retrainAndReload(rows, policyContexts, seed, true);
    }

    public synchronized Map<String, Object> retrainAndReload(Integer rows, Integer policyContexts, Long seed, boolean promote) {
        int trainRows = Optional.ofNullable(rows).orElse(appProperties.getBootstrapRows());
        int trainPolicyRows = Optional.ofNullable(policyContexts).orElse(appProperties.getBootstrapPolicyContexts());
        long trainSeed = Optional.ofNullable(seed).orElse(42L);

        Path modelDir = Path.of(appProperties.getModelPath());
        Map<String, Object> summary = bootstrapModelArtifacts(modelDir, trainRows, trainPolicyRows, trainSeed, promote);
        reloadModels();
        return summary;
    }

    public synchronized Map<String, Object> promoteChallenger(String family) {
        Path modelDir = Path.of(appProperties.getModelPath());
        manifest = loadManifest(modelDir);
        ModelRegistryManifest.FamilyEntry entry = familyEntry(family, manifest);
        if (entry == null) {
            return Map.of("status", "error", "message", "Unknown family: " + family);
        }
        if (isBlank(entry.getChallenger())) {
            return Map.of("status", "error", "message", "No challenger set for family: " + family);
        }

        GateEvaluation gate = evaluatePromotionGate(family, modelDir, entry, entry.getChallenger());
        applyGateToEntry(entry, gate);
        if (!gate.passed()) {
            manifest.setUpdatedAt(Instant.now().toString());
            persistManifest(modelDir, manifest);
            Map<String, Object> failed = new LinkedHashMap<>();
            failed.put("status", "error");
            failed.put("message", gate.reason());
            failed.put("family", family);
            failed.put("candidate", entry.getChallenger());
            failed.put("checks", gate.checks());
            return failed;
        }

        entry.setPreviousChampion(entry.getChampion());
        entry.setChampion(entry.getChallenger());
        entry.setChallenger(null);
        manifest.setUpdatedAt(Instant.now().toString());
        persistManifest(modelDir, manifest);
        reloadModels();
        return Map.of("status", "ok", "family", family, "champion", entry.getChampion());
    }

    public synchronized Map<String, Object> rollbackChampion(String family) {
        Path modelDir = Path.of(appProperties.getModelPath());
        manifest = loadManifest(modelDir);
        ModelRegistryManifest.FamilyEntry entry = familyEntry(family, manifest);
        if (entry == null) {
            return Map.of("status", "error", "message", "Unknown family: " + family);
        }
        if (isBlank(entry.getPreviousChampion())) {
            return Map.of("status", "error", "message", "No previous champion available for family: " + family);
        }
        String oldChampion = entry.getChampion();
        entry.setChampion(entry.getPreviousChampion());
        entry.setPreviousChampion(oldChampion);
        manifest.setUpdatedAt(Instant.now().toString());
        persistManifest(modelDir, manifest);
        reloadModels();
        return Map.of("status", "ok", "family", family, "champion", entry.getChampion());
    }

    public synchronized Map<String, Object> evaluateChallenger(String family) {
        Path modelDir = Path.of(appProperties.getModelPath());
        manifest = loadManifest(modelDir);
        ModelRegistryManifest.FamilyEntry entry = familyEntry(family, manifest);
        if (entry == null) {
            return Map.of("status", "error", "message", "Unknown family: " + family);
        }
        if (isBlank(entry.getChallenger())) {
            return Map.of("status", "error", "message", "No challenger set for family: " + family);
        }
        GateEvaluation gate = evaluatePromotionGate(family, modelDir, entry, entry.getChallenger());
        applyGateToEntry(entry, gate);
        manifest.setUpdatedAt(Instant.now().toString());
        persistManifest(modelDir, manifest);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("status", "ok");
        response.put("family", family);
        response.put("candidate", entry.getChallenger());
        response.put("champion", entry.getChampion());
        response.put("passed", gate.passed());
        response.put("reason", gate.reason());
        response.put("checks", gate.checks());
        return response;
    }

    public ModelRegistry getRegistry() {
        return registry;
    }

    public Map<String, Object> registryStats() {
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("model_available", registry.isModelAvailable());
        stats.put("registry_size", registry.getTenantJourneyModels().size());
        stats.put("has_dropoff", registry.getDropoffModel() != null);
        stats.put("has_policy", registry.getPolicyModel() != null);
        stats.put(
            "default_action_version",
            Optional.ofNullable(registry.getDefaultActionModel())
                .map(v -> v.getMetadata().getModelVersion())
                .orElse(null)
        );
        stats.put("action_champion", manifest.getAction() == null ? null : manifest.getAction().getChampion());
        stats.put("action_challenger", manifest.getAction() == null ? null : manifest.getAction().getChallenger());
        stats.put("dropoff_champion", manifest.getDropoff() == null ? null : manifest.getDropoff().getChampion());
        stats.put("dropoff_challenger", manifest.getDropoff() == null ? null : manifest.getDropoff().getChallenger());
        stats.put("policy_champion", manifest.getPolicy() == null ? null : manifest.getPolicy().getChampion());
        stats.put("policy_challenger", manifest.getPolicy() == null ? null : manifest.getPolicy().getChallenger());
        stats.put("action_gate_passed", manifest.getAction() == null ? null : manifest.getAction().getLastGatePassed());
        stats.put("dropoff_gate_passed", manifest.getDropoff() == null ? null : manifest.getDropoff().getLastGatePassed());
        stats.put("policy_gate_passed", manifest.getPolicy() == null ? null : manifest.getPolicy().getLastGatePassed());
        stats.put("action_gate_checks", manifest.getAction() == null ? null : manifest.getAction().getGateChecks());
        stats.put("dropoff_gate_checks", manifest.getDropoff() == null ? null : manifest.getDropoff().getGateChecks());
        stats.put("policy_gate_checks", manifest.getPolicy() == null ? null : manifest.getPolicy().getGateChecks());
        return stats;
    }

    private void bootstrapModelArtifacts(Path modelDir) {
        bootstrapModelArtifacts(modelDir, appProperties.getBootstrapRows(), appProperties.getBootstrapPolicyContexts(), 42L, true);
    }

    private Map<String, Object> bootstrapModelArtifacts(Path modelDir, int rows, int policyContexts, long seed, boolean promote) {
        Map<String, Object> summary = new LinkedHashMap<>();
        try {
            LOGGER.info("Bootstrapping Java models rows={} policyContexts={} path={} promote={}", rows, policyContexts, modelDir, promote);
            ModelTrainingBundle bundle = modelTrainerService.trainDefaultBundle(rows, policyContexts, seed);
            ModelTrainerService.PersistedModelArtifacts persisted = modelTrainerService.persistBundleWithArtifacts(bundle, modelDir);
            ModelRegistryManifest nextManifest = loadManifest(modelDir);

            GateEvaluation actionGate = evaluatePromotionGate("action", modelDir, nextManifest.getAction(), persisted.actionFile());
            GateEvaluation dropoffGate = evaluatePromotionGate("dropoff", modelDir, nextManifest.getDropoff(), persisted.dropoffFile());
            GateEvaluation policyGate = evaluatePromotionGate("policy", modelDir, nextManifest.getPolicy(), persisted.policyFile());
            applyGateToEntry(nextManifest.getAction(), actionGate);
            applyGateToEntry(nextManifest.getDropoff(), dropoffGate);
            applyGateToEntry(nextManifest.getPolicy(), policyGate);

            boolean promoteAction = promote && actionGate.passed();
            boolean promoteDropoff = promote && dropoffGate.passed();
            boolean promotePolicy = promote && policyGate.passed();

            applyNewArtifact(nextManifest.getAction(), persisted.actionFile(), promoteAction);
            applyNewArtifact(nextManifest.getDropoff(), persisted.dropoffFile(), promoteDropoff);
            applyNewArtifact(nextManifest.getPolicy(), persisted.policyFile(), promotePolicy);

            if (promote && !promoteAction) {
                LOGGER.warn("Promotion gate blocked action candidate {}", persisted.actionFile());
            }
            if (promote && !promoteDropoff) {
                LOGGER.warn("Promotion gate blocked dropoff candidate {}", persisted.dropoffFile());
            }
            if (promote && !promotePolicy) {
                LOGGER.warn("Promotion gate blocked policy candidate {}", persisted.policyFile());
            }

            summary.put("requested_promote", promote);
            summary.put("action_promoted", promoteAction);
            summary.put("dropoff_promoted", promoteDropoff);
            summary.put("policy_promoted", promotePolicy);
            summary.put("action_gate", actionGate.checks());
            summary.put("dropoff_gate", dropoffGate.checks());
            summary.put("policy_gate", policyGate.checks());
            summary.put("action_candidate", persisted.actionFile());
            summary.put("dropoff_candidate", persisted.dropoffFile());
            summary.put("policy_candidate", persisted.policyFile());

            nextManifest.setUpdatedAt(Instant.now().toString());
            persistManifest(modelDir, nextManifest);
        } catch (Exception e) {
            LOGGER.error("Model bootstrap failed", e);
            summary.put("status", "error");
            summary.put("message", "Model bootstrap failed: " + e.getMessage());
            return summary;
        }
        summary.put("status", "ok");
        return summary;
    }

    private List<Path> scanJson(Path modelDir) {
        try (var stream = Files.list(modelDir)) {
            return stream
                .filter(path -> path.getFileName().toString().endsWith(".json"))
                .filter(path -> !path.getFileName().toString().equals(appProperties.getModelRegistryFile()))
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

    private String firstAvailable(Map<String, ?> byFile, String preferred, String fallback) {
        if (!isBlank(preferred) && byFile.containsKey(preferred)) {
            return preferred;
        }
        if (!isBlank(fallback) && byFile.containsKey(fallback)) {
            return fallback;
        }
        return byFile.keySet().stream().findFirst().orElse(null);
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private Path manifestPath(Path modelDir) {
        return modelDir.resolve(appProperties.getModelRegistryFile());
    }

    private ModelRegistryManifest loadManifest(Path modelDir) {
        Path manifestPath = manifestPath(modelDir);
        try {
            if (Files.exists(manifestPath)) {
                ModelRegistryManifest loaded = modelSerde.readRegistryManifest(manifestPath);
                if (loaded.getAction() == null) loaded.setAction(new ModelRegistryManifest.FamilyEntry());
                if (loaded.getDropoff() == null) loaded.setDropoff(new ModelRegistryManifest.FamilyEntry());
                if (loaded.getPolicy() == null) loaded.setPolicy(new ModelRegistryManifest.FamilyEntry());
                return loaded;
            }
        } catch (Exception e) {
            LOGGER.warn("Unable to read model registry manifest from {}", manifestPath, e);
        }
        return new ModelRegistryManifest();
    }

    private void persistManifest(Path modelDir, ModelRegistryManifest manifest) {
        try {
            modelSerde.writeRegistryManifest(manifest, manifestPath(modelDir));
        } catch (Exception e) {
            LOGGER.warn("Unable to persist model registry manifest into {}", manifestPath(modelDir), e);
        }
    }

    private void applyNewArtifact(ModelRegistryManifest.FamilyEntry entry, String artifactFile, boolean promote) {
        if (entry == null) return;
        if (isBlank(entry.getChampion())) {
            entry.setChampion(artifactFile);
            entry.setChallenger(null);
            return;
        }
        if (promote) {
            entry.setPreviousChampion(entry.getChampion());
            entry.setChampion(artifactFile);
            entry.setChallenger(null);
            return;
        }
        entry.setChallenger(artifactFile);
    }

    private void applyGateToEntry(ModelRegistryManifest.FamilyEntry entry, GateEvaluation gate) {
        if (entry == null || gate == null) return;
        entry.setLastGatePassed(gate.passed());
        entry.setLastGateReason(gate.reason());
        entry.setLastGateAt(Instant.now().toString());
        entry.setGateChecks(gate.checks());
    }

    private GateEvaluation evaluatePromotionGate(
        String family,
        Path modelDir,
        ModelRegistryManifest.FamilyEntry entry,
        String candidateFile
    ) {
        if (entry == null || isBlank(candidateFile)) {
            return new GateEvaluation(false, "Candidate artifact is missing", Map.of("artifact", "FAIL missing_candidate"));
        }
        if (isBlank(entry.getChampion())) {
            return new GateEvaluation(true, "Initial champion bootstrap promotion allowed", Map.of("bootstrap", "PASS initial_champion"));
        }

        Optional<ModelFileArtifact> candidate = readArtifact(modelDir, candidateFile);
        if (candidate.isEmpty()) {
            return new GateEvaluation(false, "Candidate artifact could not be loaded", Map.of("artifact", "FAIL unreadable_candidate"));
        }
        Optional<ModelFileArtifact> champion = readArtifact(modelDir, entry.getChampion());
        if (champion.isEmpty()) {
            return new GateEvaluation(true, "Champion artifact missing, allowing recovery promotion", Map.of("champion", "PASS missing_champion_recovery"));
        }

        Map<String, Double> candidateMetrics = Optional.ofNullable(candidate.get().getMetadata())
            .map(ModelMetadata::getMetrics)
            .orElse(Map.of());
        Map<String, Double> championMetrics = Optional.ofNullable(champion.get().getMetadata())
            .map(ModelMetadata::getMetrics)
            .orElse(Map.of());

        Map<String, String> checks = new LinkedHashMap<>();
        boolean passed = switch (normalizeFamily(family)) {
            case "action" -> evaluateActionChecks(checks, candidateMetrics, championMetrics);
            case "dropoff" -> evaluateDropoffChecks(checks, candidateMetrics, championMetrics);
            case "policy" -> evaluatePolicyChecks(checks, candidateMetrics, championMetrics);
            default -> false;
        };
        String reason = passed
            ? "Promotion gate passed"
            : "Promotion gate blocked due to quality/fairness constraints";
        return new GateEvaluation(passed, reason, checks);
    }

    private boolean evaluateActionChecks(
        Map<String, String> checks,
        Map<String, Double> candidate,
        Map<String, Double> champion
    ) {
        boolean passed = true;
        passed &= checkMin(checks, "accuracy_min", candidate, "accuracy", appProperties.getMinActionAccuracy());
        passed &= checkMin(checks, "macro_f1_min", candidate, "macro_f1", appProperties.getMinActionMacroF1());
        passed &= checkMax(checks, "log_loss_max", candidate, "log_loss", appProperties.getMaxActionLogLoss());
        passed &= checkRegressionMin(checks, "accuracy_regression", candidate, champion, "accuracy", appProperties.getPromotionMaxRegression());
        passed &= checkRegressionMin(checks, "macro_f1_regression", candidate, champion, "macro_f1", appProperties.getPromotionMaxRegression());
        passed &= checkRegressionMax(checks, "log_loss_regression", candidate, champion, "log_loss", appProperties.getPromotionMaxRegression());
        passed &= checkOptionalMax(checks, "segment_gap_max", candidate, "segment_gap_accuracy_phase", appProperties.getMaxSegmentGap());
        return passed;
    }

    private boolean evaluateDropoffChecks(
        Map<String, String> checks,
        Map<String, Double> candidate,
        Map<String, Double> champion
    ) {
        boolean passed = true;
        passed &= checkMin(checks, "auc_min", candidate, "auc", appProperties.getMinDropoffAuc());
        passed &= checkMax(checks, "brier_max", candidate, "brier", appProperties.getMaxDropoffBrier());
        passed &= checkRegressionMin(checks, "auc_regression", candidate, champion, "auc", appProperties.getPromotionMaxRegression());
        passed &= checkRegressionMax(checks, "brier_regression", candidate, champion, "brier", appProperties.getPromotionMaxRegression());
        passed &= checkOptionalMax(checks, "segment_gap_max", candidate, "segment_gap_brier_phase", appProperties.getMaxSegmentGap());
        return passed;
    }

    private boolean evaluatePolicyChecks(
        Map<String, String> checks,
        Map<String, Double> candidate,
        Map<String, Double> champion
    ) {
        boolean passed = true;
        passed &= checkMin(checks, "r2_min", candidate, "r2", appProperties.getMinPolicyR2());
        passed &= checkMax(checks, "rmse_max", candidate, "rmse", appProperties.getMaxPolicyRmse());
        passed &= checkRegressionMin(checks, "r2_regression", candidate, champion, "r2", appProperties.getPromotionMaxRegression());
        passed &= checkRegressionMax(checks, "rmse_regression", candidate, champion, "rmse", appProperties.getPromotionMaxRegression());
        passed &= checkOptionalMax(checks, "segment_gap_max", candidate, "segment_gap_rmse_phase", appProperties.getMaxSegmentGap());
        return passed;
    }

    private boolean checkMin(
        Map<String, String> checks,
        String checkName,
        Map<String, Double> metrics,
        String metricName,
        double threshold
    ) {
        Double candidate = metrics.get(metricName);
        if (candidate == null) {
            checks.put(checkName, "FAIL missing " + metricName);
            return false;
        }
        boolean pass = candidate >= threshold;
        checks.put(
            checkName,
            format(pass, "candidate=%.4f threshold>=%.4f", candidate, threshold)
        );
        return pass;
    }

    private boolean checkMax(
        Map<String, String> checks,
        String checkName,
        Map<String, Double> metrics,
        String metricName,
        double threshold
    ) {
        Double candidate = metrics.get(metricName);
        if (candidate == null) {
            checks.put(checkName, "FAIL missing " + metricName);
            return false;
        }
        boolean pass = candidate <= threshold;
        checks.put(
            checkName,
            format(pass, "candidate=%.4f threshold<=%.4f", candidate, threshold)
        );
        return pass;
    }

    private boolean checkRegressionMin(
        Map<String, String> checks,
        String checkName,
        Map<String, Double> candidateMetrics,
        Map<String, Double> championMetrics,
        String metricName,
        double regressionBudget
    ) {
        Double candidate = candidateMetrics.get(metricName);
        Double champion = championMetrics.get(metricName);
        if (candidate == null || champion == null) {
            checks.put(checkName, "PASS insufficient baseline");
            return true;
        }
        double floor = champion - regressionBudget;
        boolean pass = candidate >= floor;
        checks.put(checkName, format(pass, "candidate=%.4f champion=%.4f floor=%.4f", candidate, champion, floor));
        return pass;
    }

    private boolean checkRegressionMax(
        Map<String, String> checks,
        String checkName,
        Map<String, Double> candidateMetrics,
        Map<String, Double> championMetrics,
        String metricName,
        double regressionBudget
    ) {
        Double candidate = candidateMetrics.get(metricName);
        Double champion = championMetrics.get(metricName);
        if (candidate == null || champion == null) {
            checks.put(checkName, "PASS insufficient baseline");
            return true;
        }
        double ceiling = champion + regressionBudget;
        boolean pass = candidate <= ceiling;
        checks.put(checkName, format(pass, "candidate=%.4f champion=%.4f ceiling=%.4f", candidate, champion, ceiling));
        return pass;
    }

    private boolean checkOptionalMax(
        Map<String, String> checks,
        String checkName,
        Map<String, Double> metrics,
        String metricName,
        double threshold
    ) {
        Double candidate = metrics.get(metricName);
        if (candidate == null) {
            checks.put(checkName, "PASS metric unavailable");
            return true;
        }
        boolean pass = candidate <= threshold;
        checks.put(
            checkName,
            format(pass, "candidate=%.4f threshold<=%.4f", candidate, threshold)
        );
        return pass;
    }

    private String normalizeFamily(String family) {
        return family == null ? "" : family.toLowerCase(Locale.ROOT);
    }

    private String format(boolean pass, String template, Object... values) {
        return (pass ? "PASS " : "FAIL ") + String.format(Locale.US, template, values);
    }

    private Optional<ModelFileArtifact> readArtifact(Path modelDir, String filename) {
        if (isBlank(filename)) {
            return Optional.empty();
        }
        Path path = modelDir.resolve(filename);
        if (!Files.exists(path)) {
            return Optional.empty();
        }
        try {
            return Optional.of(modelSerde.readArtifact(path));
        } catch (Exception e) {
            LOGGER.warn("Unable to read model artifact {}", path, e);
            return Optional.empty();
        }
    }

    private ModelRegistryManifest.FamilyEntry familyEntry(String family, ModelRegistryManifest manifest) {
        if (family == null) return null;
        return switch (family.toLowerCase()) {
            case "action" -> manifest.getAction();
            case "dropoff" -> manifest.getDropoff();
            case "policy" -> manifest.getPolicy();
            default -> null;
        };
    }

    private record GateEvaluation(
        boolean passed,
        String reason,
        Map<String, String> checks
    ) {
    }
}
