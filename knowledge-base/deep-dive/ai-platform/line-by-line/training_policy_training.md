# Line-by-Line Deep Dive: `training/train_policy_from_decisions.py`

File: [train_policy_from_decisions.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/train_policy_from_decisions.py)

## 1. High-level overview

This script trains the ML-first policy model that predicts expected reward for `(context, action)` pairs.

Unlike drop-off classification, this is a reward regression problem used by policy argmax selection.

## 2. File flow

1. load labeled rows from `decisions` collection
2. vectorize each row as `(engineered features + phase + action one-hot)`
3. train reward regressor
4. compute global + segment metrics
5. export model artifact with metadata

## 3. Block-by-block explanation

### Lines 22-30: shared feature-builder import

- tries package import first; falls back to path-based import.

Why:
- supports both package and local script execution modes.

### Lines 32-34: action definitions

- `ACTIONS` accepted from logs includes both `NONE` and `NO_ACTION`.
- `ORDERED_ACTIONS` defines strict one-hot vector order.

Why order is critical:
- one-hot position must be stable across retraining and inference.

### Lines 36-50: vectorization helpers

- `_phase_code` maps phase to numeric.
- `_action_one_hot` normalizes `NO_ACTION -> NONE` and one-hot encodes.
- `_vectorize` combines shared features + phase + one-hot action.

Why this structure:
- policy must estimate reward for each candidate action under same context.

### Lines 52-57: `_extract_market`

Extracts market segment for fairness/quality slicing.

### Lines 59-86: `load_rows`

Mongo query filters:

- journey match
- action exists in allowed set
- `outcome_metrics.reward` exists

For each doc:

- read context, action, reward
- build vector row
- append target reward
- append market segment label

Guard condition:
- throws if fewer than `min_rows`.

Why this matters:
- prevents training on tiny sample sets that overfit.

### Lines 88-110: `_segment_mae`

Computes MAE per segment for sufficiently large groups and reports max MAE gap.

Why this exists:
- detects quality disparities across market segments.

### Lines 112-160: `train_and_export`

Pipeline:

1. train/test split
2. `RandomForestRegressor` fit
3. evaluate `mae`, `r2`, segment metrics
4. attach metadata to model
5. export artifact with joblib

Why metadata is attached:
- runtime loader and promotion logic use model metadata for compatibility and traceability.

### Lines 162-180: CLI and main

CLI defaults:

- journey
- min rows
- output path
- version label

Main flow:

- load rows -> train/export -> print report JSON.

## 4. Concepts explained

- `reward modeling`: predict utility directly instead of class probabilities.
- `context + action modeling`: required for action ranking policy.
- `segment metric`: quality/fairness visibility by market group.
- `R² and MAE`: fit quality and absolute error behavior.

## 5. Data flow walkthrough

Input:

- `decisions` docs with observed `outcome_metrics.reward`

Transform:

- vectorization -> regressor training -> metric calculation

Output:

- `policy_model_v*.pkl` with metadata and training report

Next consumer:

- ai-service `predictor.py` in `decision_type=policy` mode.

## 6. Hidden assumptions

1. stored reward reflects meaningful business objective.
2. logged action distribution has enough diversity.
3. market labels in context/request are accurate.

## 7. Improvements

1. persist training dataset fingerprint for reproducibility.
2. add calibration report for reward outputs.
3. compare with linear baseline to detect needless model complexity.

## 8. Beginner mistakes to avoid

1. changing `ORDERED_ACTIONS` without updating predictor one-hot order.
2. using rows without observed outcomes.
3. treating higher R² as the only promotion criterion.

## 9. Mental model

This script is a coach using match history:

- for each game state and move, measure points earned,
- train a model to predict expected points per move,
- deploy model so runtime can choose highest-value move.

## 10. Simple analogy

A chess tutor:

- records board position + move + final score,
- learns which moves pay off in similar positions,
- later recommends the move with highest expected payoff.
