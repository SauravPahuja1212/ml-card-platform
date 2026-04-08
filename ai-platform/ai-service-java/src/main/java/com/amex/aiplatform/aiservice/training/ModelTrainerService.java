package com.amex.aiplatform.aiservice.training;

import com.amex.aiplatform.aiservice.config.AppProperties;
import com.amex.aiplatform.aiservice.feature.FeatureSpec;
import com.amex.aiplatform.aiservice.model.BinaryLogisticModel;
import com.amex.aiplatform.aiservice.model.LinearPolicyModel;
import com.amex.aiplatform.aiservice.model.ModelMetadata;
import com.amex.aiplatform.aiservice.model.ModelSerde;
import com.amex.aiplatform.aiservice.model.OneVsRestActionModel;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class ModelTrainerService {

    private static final List<String> ACTION_CLASSES = List.of("intervene", "show_help", "continue");
    private static final Pattern ACTION_PATTERN = Pattern.compile("^model_v(\\d+)\\.json$");
    private static final Pattern DROPOFF_PATTERN = Pattern.compile("^dropoff_model_v(\\d+)\\.json$");
    private static final Pattern POLICY_PATTERN = Pattern.compile("^policy_model_v(\\d+)\\.json$");

    private final SyntheticDataGenerator syntheticDataGenerator;
    private final MongoTrainingCorpusLoader mongoTrainingCorpusLoader;
    private final AppProperties appProperties;
    private final OneVsRestActionTrainer actionTrainer;
    private final BinaryLogisticTrainer binaryTrainer;
    private final LinearRegressionTrainer linearTrainer;
    private final ModelSerde modelSerde;

    @Autowired
    public ModelTrainerService(
        SyntheticDataGenerator syntheticDataGenerator,
        ModelSerde modelSerde,
        AppProperties appProperties,
        MongoTrainingCorpusLoader mongoTrainingCorpusLoader
    ) {
        this.syntheticDataGenerator = syntheticDataGenerator;
        this.mongoTrainingCorpusLoader = mongoTrainingCorpusLoader;
        this.appProperties = appProperties;
        this.actionTrainer = new OneVsRestActionTrainer();
        this.binaryTrainer = new BinaryLogisticTrainer();
        this.linearTrainer = new LinearRegressionTrainer();
        this.modelSerde = modelSerde;
    }

    // Constructor retained for non-spring tests.
    public ModelTrainerService(
        SyntheticDataGenerator syntheticDataGenerator,
        ModelSerde modelSerde
    ) {
        this(syntheticDataGenerator, modelSerde, new AppProperties(), null);
    }

    public ModelTrainingBundle trainDefaultBundle(int classificationRows, int policyContexts, long seed) {
        TrainingCorpus corpus = selectTrainingCorpus(classificationRows, policyContexts, seed);
        List<SyntheticSample> clsRows = corpus.classificationSamples();

        double[][] x = new double[clsRows.size()][];
        int[] actionY = new int[clsRows.size()];
        int[] dropY = new int[clsRows.size()];
        for (int i = 0; i < clsRows.size(); i++) {
            SyntheticSample row = clsRows.get(i);
            x[i] = row.features();
            actionY[i] = row.actionLabel();
            dropY[i] = row.dropOffLabel();
        }

        Split split = splitIndices(clsRows.size(), seed, 0.2);
        double[][] actionTrainX = subsetRows(x, split.trainIndices());
        int[] actionTrainY = subsetInt(actionY, split.trainIndices());
        int[] dropTrainY = subsetInt(dropY, split.trainIndices());
        double[][] actionTestX = subsetRows(x, split.testIndices());
        int[] actionTestY = subsetInt(actionY, split.testIndices());
        int[] dropTestY = subsetInt(dropY, split.testIndices());

        ModelMetadata actionMeta = new ModelMetadata();
        actionMeta.setModelVersion("pending");
        actionMeta.setModelType("action");
        actionMeta.setFeatureVersion(FeatureSpec.FEATURE_VERSION);
        actionMeta.setFeatures(new ArrayList<>(FeatureSpec.FEATURE_NAMES));
        actionMeta.setClasses(new ArrayList<>(ACTION_CLASSES));
        actionMeta.setTrainingSource(corpus.source());
        actionMeta.setTrainingRows(clsRows.size());
        actionMeta.setTrainedAt(Instant.now().toString());
        actionMeta.setLifecycleStage("candidate");

        OneVsRestActionModel actionEvalModel = actionTrainer.train(
            actionTrainX,
            actionTrainY,
            ACTION_CLASSES,
            FeatureSpec.FEATURE_NAMES,
            1200,
            0.06,
            0.0005,
            actionMeta
        );
        actionMeta.setMetrics(evaluateActionModel(actionEvalModel, actionTestX, actionTestY));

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
        dropMeta.setModelVersion("pending");
        dropMeta.setModelType("binary_drop_off");
        dropMeta.setFeatureVersion(FeatureSpec.FEATURE_VERSION);
        dropMeta.setFeatures(new ArrayList<>(FeatureSpec.FEATURE_NAMES));
        dropMeta.setClasses(List.of("completed", "drop_off"));
        dropMeta.setTrainingSource(corpus.source());
        dropMeta.setTrainingRows(clsRows.size());
        dropMeta.setTrainedAt(Instant.now().toString());
        dropMeta.setLifecycleStage("candidate");

        BinaryLogisticModel dropEvalModel = binaryTrainer.train(
            actionTrainX,
            dropTrainY,
            FeatureSpec.FEATURE_NAMES,
            1400,
            0.05,
            0.0008,
            dropMeta
        );
        dropMeta.setMetrics(evaluateDropoffModel(dropEvalModel, actionTestX, dropTestY));

        BinaryLogisticModel dropModel = binaryTrainer.train(
            x,
            dropY,
            FeatureSpec.FEATURE_NAMES,
            1400,
            0.05,
            0.0008,
            dropMeta
        );

        List<PolicyTrainingRow> policyRows = corpus.policyRows();
        double[][] policyX = new double[policyRows.size()][];
        double[] policyY = new double[policyRows.size()];
        for (int i = 0; i < policyRows.size(); i++) {
            policyX[i] = policyRows.get(i).features();
            policyY[i] = policyRows.get(i).reward();
        }

        Split policySplit = splitIndices(policyRows.size(), seed + 97, 0.2);
        double[][] policyTrainX = subsetRows(policyX, policySplit.trainIndices());
        double[] policyTrainY = subsetDouble(policyY, policySplit.trainIndices());
        double[][] policyTestX = subsetRows(policyX, policySplit.testIndices());
        double[] policyTestY = subsetDouble(policyY, policySplit.testIndices());

        ModelMetadata policyMeta = new ModelMetadata();
        policyMeta.setModelVersion("pending");
        policyMeta.setModelType("policy_reward");
        policyMeta.setFeatureVersion(FeatureSpec.FEATURE_VERSION);
        policyMeta.setFeatures(SyntheticDataGenerator.policyFeatureNames());
        policyMeta.setActionSpace(new ArrayList<>(SyntheticDataGenerator.POLICY_ACTIONS));
        policyMeta.setTrainingSource(corpus.source());
        policyMeta.setTrainingRows(policyRows.size());
        policyMeta.setTrainedAt(Instant.now().toString());
        policyMeta.setLifecycleStage("candidate");
        policyMeta.setRewardWeights(Map.of("completion", 0.35, "approval_proxy", 0.20, "activation", 0.10));
        policyMeta.setUxPenalty(Map.of(
            "SHOW_TOOLTIP", 0.03,
            "MARK_OPTIONAL", 0.02,
            "SHOW_NUDGE", 0.05,
            "SHOW_CARD_FIT", 0.01,
            "NONE", 0.0
        ));

        LinearPolicyModel policyEvalModel = linearTrainer.train(
            policyTrainX,
            policyTrainY,
            SyntheticDataGenerator.policyFeatureNames(),
            2200,
            0.03,
            0.0005,
            policyMeta
        );
        policyMeta.setMetrics(evaluatePolicyModel(policyEvalModel, policyTestX, policyTestY));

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
        persistBundleWithArtifacts(bundle, modelPath);
    }

    public PersistedModelArtifacts persistBundleWithArtifacts(ModelTrainingBundle bundle, Path modelPath) throws IOException {
        int nextActionVersion = nextVersion(modelPath, ACTION_PATTERN);
        int nextDropVersion = nextVersion(modelPath, DROPOFF_PATTERN);
        int nextPolicyVersion = nextVersion(modelPath, POLICY_PATTERN);

        bundle.actionModel().getMetadata().setModelVersion("action-v" + nextActionVersion);
        bundle.dropoffModel().getMetadata().setModelVersion("dropoff-v" + nextDropVersion);
        bundle.policyModel().getMetadata().setModelVersion("policy-v" + nextPolicyVersion);

        String actionFile = "model_v" + nextActionVersion + ".json";
        String dropoffFile = "dropoff_model_v" + nextDropVersion + ".json";
        String policyFile = "policy_model_v" + nextPolicyVersion + ".json";

        modelSerde.writeActionModel(bundle.actionModel(), modelPath.resolve(actionFile));
        modelSerde.writeBinaryModel(bundle.dropoffModel(), modelPath.resolve(dropoffFile));
        modelSerde.writePolicyModel(bundle.policyModel(), modelPath.resolve(policyFile));

        return new PersistedModelArtifacts(actionFile, dropoffFile, policyFile);
    }

    private TrainingCorpus selectTrainingCorpus(int classificationRows, int policyContexts, long seed) {
        int targetRows = Math.max(classificationRows, policyContexts);
        if (appProperties.isEnableRealTraining() && mongoTrainingCorpusLoader != null) {
            Optional<TrainingCorpus> real = mongoTrainingCorpusLoader.load(targetRows, seed);
            if (real.isPresent()) {
                return real.get();
            }
        }

        List<SyntheticSample> clsRows = syntheticDataGenerator.generateClassificationSamples(classificationRows, seed);
        List<PolicyTrainingRow> policyRows = syntheticDataGenerator.generatePolicyRows(policyContexts, seed + 13);
        return new TrainingCorpus(clsRows, policyRows, "synthetic", 0);
    }

    private Map<String, Double> evaluateActionModel(OneVsRestActionModel model, double[][] x, int[] y) {
        Map<String, Double> metrics = new LinkedHashMap<>();
        if (x.length == 0 || y.length == 0) return metrics;

        int correct = 0;
        double logLoss = 0.0;
        int classes = ACTION_CLASSES.size();
        int[][] confusion = new int[classes][classes];
        double[] confidences = new double[x.length];
        int[] correctness = new int[x.length];
        int preTotal = 0;
        int inTotal = 0;
        int preCorrect = 0;
        int inCorrect = 0;

        for (int i = 0; i < x.length; i++) {
            OneVsRestActionModel.Prediction pred = model.predict(x[i]);
            int predIdx = Math.max(0, Math.min(classes - 1, pred.classIndex()));
            int trueIdx = Math.max(0, Math.min(classes - 1, y[i]));
            if (predIdx == trueIdx) correct += 1;
            if (predIdx == trueIdx) correctness[i] = 1;
            confusion[trueIdx][predIdx] += 1;
            confidences[i] = pred.confidence();

            double[] probs = pred.probabilities();
            double p = trueIdx < probs.length ? probs[trueIdx] : 1e-9;
            p = Math.max(1e-9, Math.min(1.0 - 1e-9, p));
            logLoss += -Math.log(p);

            if (isInForm(x[i], 7)) {
                inTotal += 1;
                if (predIdx == trueIdx) inCorrect += 1;
            } else {
                preTotal += 1;
                if (predIdx == trueIdx) preCorrect += 1;
            }
        }

        metrics.put("accuracy", correct / (double) x.length);
        metrics.put("log_loss", logLoss / x.length);
        metrics.put("macro_f1", macroF1(confusion));
        metrics.put("ece", expectedCalibrationError(confidences, correctness, 10));
        double preAccuracy = preTotal == 0 ? 0.0 : preCorrect / (double) preTotal;
        double inAccuracy = inTotal == 0 ? 0.0 : inCorrect / (double) inTotal;
        metrics.put("segment_gap_accuracy_phase", Math.abs(preAccuracy - inAccuracy));
        return metrics;
    }

    private Map<String, Double> evaluateDropoffModel(BinaryLogisticModel model, double[][] x, int[] y) {
        Map<String, Double> metrics = new LinkedHashMap<>();
        if (x.length == 0 || y.length == 0) return metrics;

        int correct = 0;
        double logLoss = 0.0;
        double brier = 0.0;
        double[] scores = new double[x.length];
        double[] confidences = new double[x.length];
        int[] correctness = new int[x.length];
        int preCount = 0;
        int inCount = 0;
        double preBrier = 0.0;
        double inBrier = 0.0;
        for (int i = 0; i < x.length; i++) {
            double p = model.predictProba(x[i])[1];
            scores[i] = p;
            int pred = p >= 0.5 ? 1 : 0;
            if (pred == y[i]) correct += 1;
            if (pred == y[i]) correctness[i] = 1;
            confidences[i] = Math.max(p, 1.0 - p);

            double clipped = Math.max(1e-9, Math.min(1.0 - 1e-9, p));
            logLoss += -(y[i] * Math.log(clipped) + (1 - y[i]) * Math.log(1.0 - clipped));
            double sampleBrier = Math.pow(p - y[i], 2);
            brier += sampleBrier;
            if (isInForm(x[i], 7)) {
                inCount += 1;
                inBrier += sampleBrier;
            } else {
                preCount += 1;
                preBrier += sampleBrier;
            }
        }

        metrics.put("accuracy", correct / (double) x.length);
        metrics.put("log_loss", logLoss / x.length);
        metrics.put("brier", brier / x.length);
        metrics.put("auc", auc(y, scores));
        metrics.put("ece", expectedCalibrationError(confidences, correctness, 10));
        double preAvg = preCount == 0 ? 0.0 : preBrier / preCount;
        double inAvg = inCount == 0 ? 0.0 : inBrier / inCount;
        metrics.put("segment_gap_brier_phase", Math.abs(preAvg - inAvg));
        return metrics;
    }

    private Map<String, Double> evaluatePolicyModel(LinearPolicyModel model, double[][] x, double[] y) {
        Map<String, Double> metrics = new LinkedHashMap<>();
        if (x.length == 0 || y.length == 0) return metrics;

        double mae = 0.0;
        double mse = 0.0;
        double mean = Arrays.stream(y).average().orElse(0.0);
        double sst = 0.0;
        double sse = 0.0;
        int preCount = 0;
        int inCount = 0;
        double preMse = 0.0;
        double inMse = 0.0;
        for (int i = 0; i < x.length; i++) {
            double pred = model.predict(x[i]);
            double err = pred - y[i];
            mae += Math.abs(err);
            mse += err * err;
            sse += err * err;
            double dy = y[i] - mean;
            sst += dy * dy;

            if (isInForm(x[i], FeatureSpec.FEATURE_NAMES.size())) {
                inCount += 1;
                inMse += err * err;
            } else {
                preCount += 1;
                preMse += err * err;
            }
        }

        metrics.put("mae", mae / x.length);
        metrics.put("rmse", Math.sqrt(mse / x.length));
        metrics.put("r2", sst <= 1e-12 ? 0.0 : (1.0 - (sse / sst)));
        double preRmse = preCount == 0 ? 0.0 : Math.sqrt(preMse / preCount);
        double inRmse = inCount == 0 ? 0.0 : Math.sqrt(inMse / inCount);
        metrics.put("segment_gap_rmse_phase", Math.abs(preRmse - inRmse));
        return metrics;
    }

    private boolean isInForm(double[] row, int phaseIndex) {
        if (row == null || row.length <= phaseIndex) return false;
        return row[phaseIndex] >= 0.5;
    }

    private double expectedCalibrationError(double[] confidences, int[] correctness, int bins) {
        if (confidences.length == 0) return 0.0;
        double ece = 0.0;
        for (int b = 0; b < bins; b++) {
            double lower = b / (double) bins;
            double upper = (b + 1) / (double) bins;
            double confSum = 0.0;
            double accSum = 0.0;
            int count = 0;
            for (int i = 0; i < confidences.length; i++) {
                double conf = Math.max(0.0, Math.min(1.0, confidences[i]));
                boolean inBin = b == bins - 1 ? conf >= lower && conf <= upper : conf >= lower && conf < upper;
                if (!inBin) continue;
                count += 1;
                confSum += conf;
                accSum += correctness[i];
            }
            if (count == 0) continue;
            double avgConf = confSum / count;
            double avgAcc = accSum / count;
            ece += Math.abs(avgAcc - avgConf) * (count / (double) confidences.length);
        }
        return ece;
    }

    private Split splitIndices(int total, long seed, double testRatio) {
        if (total <= 1) {
            return new Split(new int[]{0}, new int[]{0});
        }

        int testSize = Math.max(1, (int) Math.round(total * testRatio));
        if (testSize >= total) testSize = total - 1;
        int trainSize = total - testSize;

        int[] order = new int[total];
        for (int i = 0; i < total; i++) {
            order[i] = i;
        }
        Random random = new Random(seed);
        for (int i = total - 1; i > 0; i--) {
            int j = random.nextInt(i + 1);
            int tmp = order[i];
            order[i] = order[j];
            order[j] = tmp;
        }

        int[] train = Arrays.copyOfRange(order, 0, trainSize);
        int[] test = Arrays.copyOfRange(order, trainSize, total);
        return new Split(train, test);
    }

    private double[][] subsetRows(double[][] all, int[] idx) {
        double[][] out = new double[idx.length][];
        for (int i = 0; i < idx.length; i++) {
            out[i] = all[idx[i]];
        }
        return out;
    }

    private int[] subsetInt(int[] all, int[] idx) {
        int[] out = new int[idx.length];
        for (int i = 0; i < idx.length; i++) {
            out[i] = all[idx[i]];
        }
        return out;
    }

    private double[] subsetDouble(double[] all, int[] idx) {
        double[] out = new double[idx.length];
        for (int i = 0; i < idx.length; i++) {
            out[i] = all[idx[i]];
        }
        return out;
    }

    private double macroF1(int[][] confusion) {
        int classes = confusion.length;
        double sum = 0.0;
        for (int c = 0; c < classes; c++) {
            int tp = confusion[c][c];
            int fp = 0;
            int fn = 0;
            for (int i = 0; i < classes; i++) {
                if (i != c) {
                    fp += confusion[i][c];
                    fn += confusion[c][i];
                }
            }
            double precision = tp + fp == 0 ? 0.0 : tp / (double) (tp + fp);
            double recall = tp + fn == 0 ? 0.0 : tp / (double) (tp + fn);
            double f1 = precision + recall == 0 ? 0.0 : (2 * precision * recall) / (precision + recall);
            sum += f1;
        }
        return sum / classes;
    }

    private double auc(int[] yTrue, double[] yScore) {
        int positives = 0;
        int negatives = 0;
        for (int label : yTrue) {
            if (label == 1) positives += 1;
            else negatives += 1;
        }
        if (positives == 0 || negatives == 0) {
            return 0.5;
        }

        Integer[] idx = new Integer[yTrue.length];
        for (int i = 0; i < yTrue.length; i++) {
            idx[i] = i;
        }
        Arrays.sort(idx, (a, b) -> Double.compare(yScore[b], yScore[a]));

        double tp = 0.0;
        double fp = 0.0;
        double prevTp = 0.0;
        double prevFp = 0.0;
        double prevScore = Double.NaN;
        double area = 0.0;

        for (int i : idx) {
            double score = yScore[i];
            if (!Double.isNaN(prevScore) && score != prevScore) {
                area += trapezoid(fp / negatives, tp / positives, prevFp / negatives, prevTp / positives);
                prevFp = fp;
                prevTp = tp;
            }
            if (yTrue[i] == 1) tp += 1.0;
            else fp += 1.0;
            prevScore = score;
        }

        area += trapezoid(1.0, 1.0, prevFp / negatives, prevTp / positives);
        return area;
    }

    private double trapezoid(double x1, double y1, double x0, double y0) {
        return (x1 - x0) * (y1 + y0) * 0.5;
    }

    private int nextVersion(Path modelPath, Pattern pattern) throws IOException {
        int maxVersion = 0;
        if (!Files.exists(modelPath)) {
            Files.createDirectories(modelPath);
            return 1;
        }
        try (var stream = Files.list(modelPath)) {
            for (Path path : stream.toList()) {
                Matcher matcher = pattern.matcher(path.getFileName().toString());
                if (!matcher.matches()) continue;
                int version = Integer.parseInt(matcher.group(1));
                if (version > maxVersion) maxVersion = version;
            }
        }
        return maxVersion + 1;
    }

    private record Split(int[] trainIndices, int[] testIndices) {
    }

    public record PersistedModelArtifacts(
        String actionFile,
        String dropoffFile,
        String policyFile
    ) {
    }
}
