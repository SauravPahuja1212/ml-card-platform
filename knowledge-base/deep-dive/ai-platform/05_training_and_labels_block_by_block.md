# 05 Training and Label Engineering (In-Depth)

This batch covers:

- `ai-platform/training/**`
- parts of `ai-platform/ai-service/train_*.py`

Focus: how data becomes labels, features, models, and production artifacts.

---

## 1. High-level purpose

Training code exists to:

1. fetch event/decision telemetry
2. engineer features (same logic as inference)
3. create labels from true outcomes
4. train models
5. evaluate and export artifacts
6. promote/reload safely

---

## 2. Training entrypoint

### File: `/ai-platform/training/train.py`

#### What it does
Legacy-compatible CLI pipeline:

- parse args
- load config
- fetch events by journey
- engineer features + labels
- train model
- export artifact
- print metrics

#### Important quality behavior
- exits cleanly when no events or single-class labels
- avoids fake training success on invalid datasets

---

## 3. Data fetch

### File: `/ai-platform/training/pipeline/fetch.py`

- Connects to Mongo via configured URI.
- Queries `events` by journey.
- Returns list of raw documents.

Why this is simple:
- feature/label logic belongs in `features.py`, not query code.

---

## 4. Label engineering (critical)

### File: `/ai-platform/training/pipeline/features.py`

This is the most important training file.

### Block-by-block explanation

1. **Feature builder import block**
- imports shared `build_feature_map` and `FEATURE_NAMES`.
- why: strict parity with inference.

2. **raw extraction helpers**
- `_extract_features(...)`, `_extract_field(...)`, `_extract_action_signal(...)`, `_extract_completion(...)`.
- why: telemetry can come from multiple payload shapes (`interaction` or legacy payload).

3. **session aggregation loop**
- groups events by `sessionId`.
- aggregates behavior (sum/max depending on signal semantics).

4. **outcome filtering**
- excludes sessions with no completion/drop_off observation.
- why: label quality over row count.

5. **primary label creation**
- `y=1` for drop_off, `y=0` for completion.
- why: true supervised signal.

6. **derived labels for future use**
- `assist_success`, `struggle`, `smooth_completion`.
- why: future action-effectiveness and policy learning.

7. **feature map conversion**
- builds final ordered vectors using shared builder.

### What would be wrong

- `if time_spent > X: drop_off=1` style labels.
- This leaks heuristic assumptions into labels and can train circular logic.

---

## 5. Model training internals

### File: `/ai-platform/training/pipeline/trainer.py`

- model registry pattern (`register_model`) enables extensibility.
- default logistic regression baseline.
- returns metrics and feature importances.

Why logistic regression here:
- interpretable baseline.
- fast to train.
- robust for tabular low-latency deployment.

### File: `/ai-platform/training/pipeline/exporter.py`

- attaches metadata (`model_version`, `journey`) to artifact.
- writes `model_v{version}.pkl`.

Why metadata matters:
- runtime model routing and observability depend on it.

---

## 6. Synthetic bootstrap training

### File: `/ai-platform/training/synthetic_train.py`

Used when real data is insufficient.

#### Design choices

1. Persona-based generation:
- `careful_user`, `confused_user`, `fast_user`, `frustrated_user`.

2. Overlapping distributions:
- avoids trivial separability and unrealistic perfect accuracy.

3. Outcome-sampled labels:
- computes completion probability from friction/progress + noise.
- samples actual outcome; label is not deterministic threshold.

4. Shared feature builder usage:
- keeps synthetic training vectors consistent with inference.

---

## 7. Policy reward training

### File: `/ai-platform/training/train_policy_from_decisions.py`

#### What it trains

A model for expected reward of (context, action), not just drop-off classification.

#### Flow

1. load rows from `decisions` collection where `outcome_metrics.reward` exists.
2. vectorize context + candidate action one-hot.
3. train regressor.
4. evaluate MAE/R2 + segment fairness gap.
5. export candidate model.

Why this is ML-first friendly:
- lets runtime score all actions and pick highest expected reward under guardrails.

---

## 8. Continuous retraining and promotion

### File: `/ai-platform/training/continuous_retrain.py`

#### Responsibilities

1. check labeled row threshold
2. train candidate model
3. compare candidate metrics against quality gates and champion
4. promote candidate to versioned production artifact
5. optionally trigger model reload endpoint

#### Why gates matter

Without gates, automatic retraining can deploy regressions.

---

## 9. Seed script for local demos

### File: `/ai-platform/training/seed_demo_training_data.py`

- inserts realistic decision/outcome docs for demos.
- supports distributions across tenants/actions/outcomes.

Why useful:
- reliable local demo state and repeatable onboarding.

---

## 10. Hidden assumptions in training stack

1. Outcome events are correctly associated to sessions.
2. Session aggregation granularity is adequate.
3. Decision logs include enough context to learn policy reward.
4. Segment proxy extraction (e.g., market) is present and accurate.

---

## 11. Common mistakes to avoid

1. Training on rows without real outcomes.
2. Forgetting to use shared feature builder.
3. Ignoring single-class data warnings.
4. Promoting models without comparing against champion.

---

## 12. Mental model and analogy

Mental model: training is the **learning factory**.

Analogy:

- raw logs = customer call recordings
- label engineering = marking successful/failed calls
- training = coaching model from past calls
- promotion gates = quality review before new script goes live

