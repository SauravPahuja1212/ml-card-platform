# Line-by-Line Deep Dive: `training/pipeline/features.py`

File: [features.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/pipeline/features.py)

## 1. High-level overview

This file builds training matrix `X` and labels `y` from raw event logs.
Its most important property is outcome-based labeling from observed completion/drop-off events.

It is the foundation for model quality: if labels are wrong, no model can recover.

## 2. File flow

1. extract normalized feature fields from heterogeneous event payloads
2. aggregate event-level interactions into session-level rows
3. keep only sessions with observed outcomes
4. build labels from outcomes (`drop_off=1`, `completion=0`)
5. compute additional derived labels for future policy datasets
6. generate feature vectors using shared feature builder

## 3. Block-by-block explanation

### Lines 19-24: shared feature-builder import

- imports `FEATURE_NAMES` and `build_feature_map` from shared Python builder.

Why this matters:
- enforces train/inference feature consistency.

### Lines 26-34: `_to_number`

- protects against invalid numeric values and NaN.

Why:
- bad raw telemetry must not break pipeline or poison vectors.

### Lines 36-89: `_extract_features`

Reads from multiple compatibility locations:

- `interaction.features`
- `payload.features`
- legacy top-level `payload` keys

Normalizes/clamps:

- `step_index >= 1`
- `progress_ratio in [0,1]`
- non-negative numeric fields

Why multi-source extraction exists:
- supports migrations without losing historical training data.

### Lines 91-96: `_extract_field`

Finds field context from `interaction.field`, `payload.field`, or `payload.fieldId`.

### Lines 98-105: `_extract_action_signal`

Normalizes intervention outcome flags:

- `action_shown`
- `action_accepted`
- `action_dismissed`

Why these are useful:
- future action-effectiveness and policy-learning datasets.

### Lines 107-122: `_extract_completion`

Outcome precedence:

1. explicit `eventType` (`completion`, `drop_off`)
2. fallback boolean `completed` in payload/interaction

Why this design:
- hard event types are strongest labels; booleans are compatibility fallback.

### Lines 124-184: session aggregation loop

For each event:

- group by `sessionId`
- aggregate numeric behavior (sum or max depending on signal semantics)
- merge action/outcome booleans

Aggregation choices matter:

- `time_spent`, `step_index`, `progress_ratio`, `session_age_ms` use `max`
- keystroke/backspace/error/focus use additive behavior totals

### Lines 185-200: empty and unlabeled guard clauses

Returns empty arrays when:

- no sessions exist
- no sessions have observed outcome

Why this is good:
- avoids training on unlabeled/noisy data.

### Lines 201-219: derived label thresholds from quantiles

Computes cohort thresholds from actual batch distribution:

- `high_error_ratio` (70th percentile)
- `high_time_spent` (70th)
- `low_errors` (30th)

Builds derived labels:

- `assist_success`
- `struggle`
- `smooth_completion`

Why quantiles instead of fixed constants:
- adapts to data distribution changes across journeys.

### Lines 220-239: feature map and final arrays

- reconstructs context object per session
- calls shared `build_feature_map`
- orders vector by `FEATURE_NAMES`
- returns `X`, `y`

Why order matters:
- model weights map to positions, not keys.

## 4. Concepts explained

- `label engineering`: defining target variable from true outcomes.
- `session aggregation`: compress many interactions into one training row.
- `derived labels`: extra outcomes for diagnostics/future multi-task modeling.
- `feature parity`: same engineered logic across train and inference.

## 5. Data flow walkthrough

Input:

- list of raw event documents from Mongo

Transform:

- normalize -> aggregate -> label -> feature vectorization

Output:

- `X: np.ndarray[n_samples, n_features]`
- `y: np.ndarray[n_samples]` (`1=drop_off`, `0=completion`)

Next consumer:

- `trainer.py` model fitting.

## 6. Hidden assumptions

1. session ID reliably groups a single journey attempt.
2. completion/drop-off is eventually observed for enough sessions.
3. event streams are not heavily duplicated.

## 7. Improvements

1. add event de-duplication keys in aggregation.
2. emit feature/label diagnostics summary artifact per run.
3. persist derived labels dataset for policy offline analysis.

## 8. Beginner mistakes to avoid

1. replacing outcome labels with threshold labels on raw metrics.
2. changing `FEATURE_NAMES` order without retraining.
3. training on sessions without true outcomes.

## 9. Mental model

This file is a data refinery:

- raw event oil enters,
- contaminants removed,
- output is clean fuel (`X`, `y`) for model engine.

## 10. Simple analogy

A teacher grading full semester performance:

- does not grade from one quiz alone,
- combines all classroom interactions by student,
- assigns final pass/fail from actual final result.
