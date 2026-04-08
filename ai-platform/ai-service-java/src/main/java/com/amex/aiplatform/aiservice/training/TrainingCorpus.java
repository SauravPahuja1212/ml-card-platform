package com.amex.aiplatform.aiservice.training;

import java.util.List;

public record TrainingCorpus(
    List<SyntheticSample> classificationSamples,
    List<PolicyTrainingRow> policyRows,
    String source,
    int skippedRows
) {
}
