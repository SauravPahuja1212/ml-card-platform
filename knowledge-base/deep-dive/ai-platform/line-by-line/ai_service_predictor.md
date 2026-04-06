# Line-by-Line Deep Dive: `ai-service/app/models/predictor.py`

File: [predictor.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/models/predictor.py)

## 1. High-level overview

`predictor.py` is the inference core of ai-service.
It routes between action model, drop-off model, and policy reward model while preserving feature consistency and explainability metadata.

This file is where model math turns request context into decision outputs.

## 2. File flow

1. build engineered feature map (shared builder preferred)
2. if `decision_type == policy`, score expected reward for candidate action
3. else run action model
4. optionally enrich with drop-off risk model
5. optionally run shadow model
6. return typed `PredictResponse`

## 3. Block-by-block explanation

### Lines 24-58: constants and feature order

Key constants:

- `_FEATURE_VERSION`
- policy action list
- class-to-action mapping
- drop-off bands
- default engineered feature ordering

Why feature ordering is explicit:
- sklearn models bind weights by feature index, not by feature name.

### Lines 60-75: shared feature-builder import with fallback

- tries importing Python shared feature builder from `feature-builder/python`.
- falls back to local engineered feature function if import fails.

Why this dual path exists:
- robustness in varied runtime layouts.

Risk:
- fallback logic can drift from shared builder if not tested.

### Lines 78-110: numeric coercion and field typing helpers

- `_to_number` hardens against NaN and invalid types.
- `_infer_field_name` and `_field_type_code` convert text field context to numeric code.

Why this is required:
- models expect numeric vectors only.

### Lines 112-153: local feature engineering fallback

Computes derived behavioral features:

- hesitation, typing speed, error ratio, progress rate, focus intensity, focus switch rate, stability.

Why these features matter:
- they capture interaction behavior quality, not just raw counts.

### Lines 155-177: `_build_engineered_feature_map`

Flow:

1. convert context Pydantic object to dict
2. build shared map if available
3. overlay request-provided `engineered_features` if present

Why overlay is supported:
- gateway can pass precomputed features to guarantee train/inference parity.

### Lines 179-190: `_align_feature_vector`

Pads or truncates vector to model’s expected input size (`n_features_in_`).

Why this exists:
- backward compatibility across feature-version migrations.

### Lines 192-238: model resolution helpers

- `_get_model_version`, `_is_dropoff_model`
- `_get_dropoff_model`, `_get_action_model`, `_get_policy_model`

Purpose:
- keep runtime routing explicit and testable.

### Lines 240-255: `_action_from_classifier`

- handles multi-class and binary classifier variants.
- maps to action labels and confidence.

Why binary fallback exists:
- supports legacy binary models without breaking endpoint.

### Lines 257-291: `_explain_linear_model`

Computes top feature contributions via `coef * feature_value` and returns top 3 impacts.

Why this method:
- simple, interpretable explainability for linear models.

### Lines 294-315: drop-off helpers

- `_dropoff_from_model` computes risk and confidence band.
- `_abandonment_action_from_risk` maps risk to action intent.

### Lines 317-330: shadow prediction

Runs optional shadow model inference without affecting primary decision.

Why shadow mode:
- compare candidate model behavior safely before promotion.

### Lines 332-360: policy vectorization and reward prediction

- `_policy_feature_vector` appends `phase_code` and action one-hot to base features.
- `_predict_policy_reward` executes regression inference.

Why action one-hot is appended:
- policy model predicts reward for `(context + action)` tuple, not context alone.

### Lines 363-436: `predict(request)` main entry

Path A: policy mode

1. resolve policy model
2. build policy feature vector
3. predict expected reward
4. compute explainability and return

Path B: action mode

1. resolve action model
2. infer action/confidence
3. optionally compute drop-off risk with dedicated model
4. override action for abandonment if risk model applies
5. add top factors + optional shadow
6. return response

## 4. Concepts explained

- `multi-model routing`: different models for different decisions.
- `feature parity`: same feature definitions for inference and training.
- `shadow mode`: non-impactful model evaluation in production traffic.
- `explainability`: feature-level reason hints for debugging and trust.

## 5. Data flow walkthrough

Input:

- validated `PredictRequest`

Transform:

- feature map -> vector alignment -> model scoring -> action/risk/explainability assembly

Output:

- `PredictResponse` with action, confidence, optional risk, expected reward, top factors, shadow result.

## 6. Hidden assumptions

1. request context provides minimum required behavioral fields.
2. action/policy/dropoff artifacts are compatible with current feature versions.
3. confidence interpretation is meaningful for downstream gating.

## 7. Improvements

1. strict feature-version mismatch checks with explicit error codes.
2. richer explainability path for non-linear policy models.
3. calibration metrics emitted alongside predictions.

## 8. Beginner mistakes to avoid

1. changing feature order without retraining model artifacts.
2. removing `_align_feature_vector` during version transition.
3. assuming drop-off confidence band equals policy confidence.

## 9. Mental model

This file is an air-traffic controller:

- picks the right runway (model)
- aligns aircraft dimensions (feature vector)
- routes landing decision with safety metadata

## 10. Simple analogy

A medical triage system:

- same patient data is interpreted by specialist models,
- one predicts risk, another suggests action,
- a supervisor records top reasons and keeps trial protocol results separate (shadow).
