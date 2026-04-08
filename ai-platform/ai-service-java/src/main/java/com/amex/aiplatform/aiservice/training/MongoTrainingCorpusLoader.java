package com.amex.aiplatform.aiservice.training;

import com.amex.aiplatform.aiservice.config.AppProperties;
import com.amex.aiplatform.aiservice.dto.BehavioralMetrics;
import com.amex.aiplatform.aiservice.feature.FeatureBuilder;
import com.amex.aiplatform.aiservice.feature.FeatureVector;
import com.mongodb.client.FindIterable;
import com.mongodb.client.MongoClient;
import com.mongodb.client.MongoClients;
import com.mongodb.client.MongoCollection;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import org.bson.Document;
import org.bson.conversions.Bson;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import static com.mongodb.client.model.Filters.and;
import static com.mongodb.client.model.Filters.exists;
import static com.mongodb.client.model.Filters.gte;
import static com.mongodb.client.model.Filters.in;
import static com.mongodb.client.model.Sorts.descending;

@Component
public class MongoTrainingCorpusLoader {

    private static final Logger LOGGER = LoggerFactory.getLogger(MongoTrainingCorpusLoader.class);
    private final AppProperties appProperties;
    private final FeatureBuilder featureBuilder;

    public MongoTrainingCorpusLoader(AppProperties appProperties, FeatureBuilder featureBuilder) {
        this.appProperties = appProperties;
        this.featureBuilder = featureBuilder;
    }

    public Optional<TrainingCorpus> load(int maxRows, long seed) {
        if (maxRows <= 0) {
            return Optional.empty();
        }

        String uri = safe(appProperties.getTrainingMongoUri());
        if (uri.isBlank()) {
            return Optional.empty();
        }

        List<SyntheticSample> classification = new ArrayList<>();
        List<PolicyTrainingRow> policy = new ArrayList<>();
        int skipped = 0;

        Instant lookbackStart = Instant.now().minus(appProperties.getTrainingLookbackDays(), ChronoUnit.DAYS);
        Bson filter = and(
            exists("request.context"),
            exists("response.action"),
            in("outcome", List.of("completion", "drop_off")),
            gte("createdAt", Date.from(lookbackStart))
        );

        try (MongoClient client = MongoClients.create(uri)) {
            MongoCollection<Document> decisions = client
                .getDatabase(appProperties.getTrainingMongoDatabase())
                .getCollection("decisions");

            FindIterable<Document> docs = decisions
                .find(filter)
                .sort(descending("createdAt"))
                .limit(Math.max(maxRows * 3, maxRows + 500));

            for (Document doc : docs) {
                if (classification.size() >= maxRows && policy.size() >= maxRows) {
                    break;
                }

                Document request = doc.get("request", Document.class);
                Document response = doc.get("response", Document.class);
                Document outcomeMetrics = doc.get("outcome_metrics", Document.class);
                if (request == null || response == null) {
                    skipped += 1;
                    continue;
                }

                Document contextDoc = request.get("context", Document.class);
                String outcome = safe(doc.getString("outcome")).toLowerCase(Locale.ROOT);
                String rawAction = safe(response.getString("action"));
                if (contextDoc == null || outcome.isBlank() || rawAction.isBlank()) {
                    skipped += 1;
                    continue;
                }

                BehavioralMetrics context = toBehavioralMetrics(contextDoc);
                if (context.getTimeSpent() == null || context.getKeystrokes() == null || context.getBackspaces() == null || context.getFocusCount() == null) {
                    skipped += 1;
                    continue;
                }

                FeatureVector fv = featureBuilder.build(context, context.getField(), null);
                int actionLabel = actionLabel(rawAction);
                int dropOffLabel = "drop_off".equals(outcome) ? 1 : 0;
                classification.add(new SyntheticSample(fv.getFeatures(), actionLabel, dropOffLabel, 0.0));

                String policyAction = policyAction(rawAction);
                double reward = observedReward(rawAction, outcome, outcomeMetrics);
                double[] policyFeatures = toPolicyFeatures(fv.getFeatures(), context.getPhase(), policyAction);
                policy.add(new PolicyTrainingRow(policyFeatures, reward));
            }
        } catch (Exception ex) {
            LOGGER.warn("Failed to load real training corpus from mongo uri={} db={}", uri, appProperties.getTrainingMongoDatabase(), ex);
            return Optional.empty();
        }

        if (classification.size() < appProperties.getMinRealRows() || policy.size() < appProperties.getMinRealPolicyRows()) {
            LOGGER.info(
                "Insufficient real training rows: actionRows={} policyRows={} minActionRows={} minPolicyRows={}",
                classification.size(),
                policy.size(),
                appProperties.getMinRealRows(),
                appProperties.getMinRealPolicyRows()
            );
            return Optional.empty();
        }

        Collections.shuffle(classification, new Random(seed));
        Collections.shuffle(policy, new Random(seed + 17));

        if (classification.size() > maxRows) {
            classification = new ArrayList<>(classification.subList(0, maxRows));
        }
        if (policy.size() > maxRows) {
            policy = new ArrayList<>(policy.subList(0, maxRows));
        }

        LOGGER.info(
            "Loaded real training corpus from mongo: actionRows={} policyRows={} skipped={}",
            classification.size(),
            policy.size(),
            skipped
        );
        return Optional.of(new TrainingCorpus(classification, policy, "real_mongo", skipped));
    }

    private BehavioralMetrics toBehavioralMetrics(Map<String, Object> context) {
        BehavioralMetrics metrics = new BehavioralMetrics();
        metrics.setTimeSpent(toDouble(context.get("time_spent"), null));
        metrics.setKeystrokes(toDouble(context.get("keystrokes"), null));
        metrics.setBackspaces(toDouble(context.get("backspaces"), null));
        metrics.setFocusCount(toDouble(context.get("focus_count"), null));
        metrics.setErrors(toDouble(context.get("errors"), 0.0));
        metrics.setStepIndex(toDouble(context.get("step_index"), 1.0));
        metrics.setProgressRatio(clamp(toDouble(context.get("progress_ratio"), 0.0), 0.0, 1.0));
        metrics.setSessionAgeMs(toDouble(context.get("session_age_ms"), 0.0));
        metrics.setFieldsTouched(toDouble(context.get("fields_touched"), 0.0));
        metrics.setConsecutiveValidInputs(toDouble(context.get("consecutive_valid_inputs"), 0.0));
        metrics.setPhase(safe((String) context.get("phase")));
        metrics.setField(firstNonBlank(
            safe((String) context.get("field")),
            safe((String) context.get("active_field"))
        ));
        metrics.setActiveField(safe((String) context.get("active_field")));
        return metrics;
    }

    private int actionLabel(String rawAction) {
        String normalized = safe(rawAction).toUpperCase(Locale.ROOT);
        if (normalized.equals("NO_ACTION") || normalized.equals("NONE") || normalized.equals("CONTINUE")) {
            return 2; // continue
        }
        if (normalized.equals("SHOW_TOOLTIP") || normalized.equals("SHOW_HELP") || normalized.equals("SHOW_QUALITY_HINT")) {
            return 1; // show_help
        }
        return 0; // intervene
    }

    private String policyAction(String rawAction) {
        String normalized = safe(rawAction).toUpperCase(Locale.ROOT);
        if (normalized.equals("NO_ACTION") || normalized.equals("NONE") || normalized.equals("CONTINUE")) return "NONE";
        if (normalized.equals("SHOW_TOOLTIP") || normalized.equals("SHOW_HELP") || normalized.equals("SHOW_QUALITY_HINT")) return "SHOW_TOOLTIP";
        if (normalized.equals("MARK_OPTIONAL") || normalized.equals("SIMPLIFY_FORM") || normalized.equals("COLLAPSE_SECTION") || normalized.equals("INTERVENE")) {
            return "MARK_OPTIONAL";
        }
        if (normalized.equals("SHOW_NUDGE") || normalized.equals("SHOW_SAVE_RESUME")) return "SHOW_NUDGE";
        if (normalized.equals("SHOW_CARD_FIT")) return "SHOW_CARD_FIT";
        return "NONE";
    }

    private double observedReward(String action, String outcome, Document outcomeMetrics) {
        if (outcomeMetrics != null) {
            Double reward = toDouble(outcomeMetrics.get("reward"), null);
            if (reward != null) return clamp(reward, -1.0, 1.0);
        }

        int completion = "completion".equalsIgnoreCase(outcome) ? 1 : 0;
        double approvalProxy = outcomeMetrics != null ? clamp(toDouble(outcomeMetrics.get("approval_proxy"), completion * 0.5), 0.0, 1.0) : completion * 0.5;
        double activation = outcomeMetrics != null ? clamp(toDouble(outcomeMetrics.get("activation"), completion * 0.4), 0.0, 1.0) : completion * 0.4;
        double uxPenalty = switch (policyAction(action)) {
            case "SHOW_TOOLTIP" -> 0.03;
            case "MARK_OPTIONAL" -> 0.02;
            case "SHOW_NUDGE" -> 0.05;
            case "SHOW_CARD_FIT" -> 0.01;
            default -> 0.0;
        };
        return clamp(0.35 * completion + 0.2 * approvalProxy + 0.1 * activation - uxPenalty, -1.0, 1.0);
    }

    private double[] toPolicyFeatures(double[] baseFeatures, String phase, String action) {
        double[] out = new double[baseFeatures.length + 1 + SyntheticDataGenerator.POLICY_ACTIONS.size()];
        System.arraycopy(baseFeatures, 0, out, 0, baseFeatures.length);
        out[baseFeatures.length] = "pre_form".equalsIgnoreCase(phase) ? 0.0 : 1.0;
        int offset = baseFeatures.length + 1;
        for (int i = 0; i < SyntheticDataGenerator.POLICY_ACTIONS.size(); i++) {
            out[offset + i] = SyntheticDataGenerator.POLICY_ACTIONS.get(i).equals(action) ? 1.0 : 0.0;
        }
        return out;
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }

    private String firstNonBlank(String first, String second) {
        if (first != null && !first.isBlank()) return first;
        return second == null ? "" : second;
    }

    private Double toDouble(Object value, Double fallback) {
        if (value == null) return fallback;
        if (value instanceof Number number) {
            double n = number.doubleValue();
            return Double.isFinite(n) ? n : fallback;
        }
        try {
            double n = Double.parseDouble(value.toString());
            return Double.isFinite(n) ? n : fallback;
        } catch (Exception ignored) {
            return fallback;
        }
    }

    private double clamp(double value, double min, double max) {
        return Math.max(min, Math.min(max, value));
    }
}
