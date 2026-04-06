# 03 AI Service Runtime (Block-by-Block Teaching)

This batch covers:

- `ai-platform/ai-service/app/**`
- `ai-platform/ai-service/train_*.py`

The AI service is the model-serving component used by gateway.

---

## A. App bootstrap and routing

### File: `/ai-platform/ai-service/app/main.py`

#### What it does
Creates FastAPI app and registers routers.

#### Block explanation

1. **Lifespan block**
- On startup: `loader.load_models()`.
- Why: fail fast if no models, and keep readiness explicit.

2. **Router registration**
- `predict`, `health`, `models`.
- Why: separate concerns:
  - prediction path
  - liveness path
  - admin model reload path

If startup model load is removed, first prediction request may fail unpredictably.

---

## B. Config and logging

### File: `/ai-platform/ai-service/app/config.py`

- Loads environment settings (`MODEL_PATH`, optional reload key, etc.).
- Why: deployment independence.

### File: `/ai-platform/ai-service/app/logger.py`

- Structured logger helper and request-context binding.
- Why: correlate prediction logs with gateway request IDs.

---

## C. Request/response contracts

### File: `/ai-platform/ai-service/app/schemas/request.py`

#### What it defines
Pydantic model for `POST /predict` request.

Important fields:

- `tenantId`, `journey`
- `context` (behavioral metrics)
- `decision_type`
- policy-scoring fields: `candidate_action`, `reward_weights`, `ux_penalty`
- `feature_version`, `engineered_features`, `shadow_mode`

#### Why strongly typed contracts matter
Prevents malformed payloads from reaching model code.

### File: `/ai-platform/ai-service/app/schemas/response.py`

Defines response shape with:

- `score`, `confidence`, `action`, `model_version`
- optional risk outputs (`drop_off_risk`, `drop_off_confidence`)
- optional explainability (`top_factors`)
- optional shadow prediction

This schema enforces predictable gateway integration.

---

## D. Model loading and registry

### File: `/ai-platform/ai-service/app/models/loader.py`

This file is critical for model lifecycle.

#### Core responsibilities

1. Scan `MODEL_PATH` for artifacts.
2. Parse filenames by convention:
   - `model_v*.pkl` (default action model)
   - `dropoff_model_v*.pkl`
   - `policy_model_v*.pkl`
   - `<tenant>_<journey>_model.pkl`
3. Load latest versions into in-memory registry.
4. Expose lookup helpers.

#### Block-by-block notes

1. **Global registry state**
- Stores loaded model handles and availability flags.
- Why: fast request-time lookup, no disk I/O on each request.

2. **Bootstrap helpers**
- If model directory is empty (dev mode), attempts seed/train scripts.
- Why: better local developer experience.
- Risk: should be disabled or controlled in strict production.

3. **`load_models()`**
- Clears state, scans files, loads artifacts, sets availability.
- Why: deterministic reload behavior.

4. **`_load_single()`**
- Classifies artifact by name regex and stores in proper slot.
- Why: simple routing by model type and version.

5. **`get_model(...)` and `get_model_by_type(...)`**
- Provide fallback logic.
- Why: gateway should still work if tenant-specific model missing.

#### Hidden assumptions

- filename semantics are trusted.
- pickle artifacts are compatible with runtime sklearn version.

---

## E. Predictor core

### File: `/ai-platform/ai-service/app/models/predictor.py`

This is the decision math layer inside ai-service.

#### 1. Feature engineering and alignment

- Uses shared Python feature builder when available.
- Falls back to local engineered features if import fails.
- Aligns vector width to `model.n_features_in_`.

Why alignment exists:
- prevents hard failure when old models expect shorter vectors.
- tradeoff: silent truncation/padding can hide drift; monitor this.

#### 2. Model routing

Routes by intent:

- `decision_type == policy` -> policy reward model
- abandonment path can use dedicated dropoff model
- otherwise use action model

#### 3. Explainability

`_explain_linear_model(...)` returns top 3 contributing features (`coef * value`).

Why this form:
- lightweight and interpretable for logistic/linear models.
- not as robust as SHAP, but operationally simple.

#### 4. Risk bands

`drop_off_risk` mapped into `LOW|MEDIUM|HIGH`.

Why:
- UX and operations can reason in discrete levels.
- easier thresholding than raw probability alone.

#### 5. Shadow mode

Can run a shadow model prediction and return it in metadata.

Why:
- compare candidate model behavior without affecting production decisions.

---

## F. API routers

### File: `/ai-platform/ai-service/app/routers/predict.py`

Flow:

1. Validate request via pydantic schema.
2. Check `loader.model_available`.
3. Call `predictor.predict(...)`.
4. Log latency and output summary.
5. Return typed response.

If model unavailable: returns 503 to gateway so gateway can fallback.

### File: `/ai-platform/ai-service/app/routers/models.py`

- Admin endpoint to reload model registry.
- Optional reload key validation.

### File: `/ai-platform/ai-service/app/routers/health.py`

- Health endpoint for probes.

---

## G. Training scripts inside ai-service folder

### `/ai-platform/ai-service/train_model.py`

- Trains logistic regression drop-off model from synthetic-but-realistic behavioral distributions.
- Uses shared feature builder (`fb_v2` parity).

### `/ai-platform/ai-service/train_policy_model.py`

- Trains expected reward regressor for policy scoring.
- Input = context features + phase + action one-hot.
- Output = expected reward.

---

## H. Common mistakes in ai-service edits

1. Adding request fields without schema updates.
2. Changing feature order without retraining compatible models.
3. Assuming every model has `predict_proba`.
4. Forgetting to reload model registry after artifact update.

---

## I. Mental model and analogy

Mental model: ai-service is the **calculator and model registry**, not policy owner.

Analogy: a laboratory instrument:

- gateway sends sample
- instrument calculates measurements
- gateway interprets measurements under policy/legal constraints

