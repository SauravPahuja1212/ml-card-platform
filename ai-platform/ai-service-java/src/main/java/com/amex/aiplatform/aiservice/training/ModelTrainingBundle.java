package com.amex.aiplatform.aiservice.training;

import com.amex.aiplatform.aiservice.model.BinaryLogisticModel;
import com.amex.aiplatform.aiservice.model.LinearPolicyModel;
import com.amex.aiplatform.aiservice.model.OneVsRestActionModel;

public record ModelTrainingBundle(
    OneVsRestActionModel actionModel,
    BinaryLogisticModel dropoffModel,
    LinearPolicyModel policyModel
) {
}
