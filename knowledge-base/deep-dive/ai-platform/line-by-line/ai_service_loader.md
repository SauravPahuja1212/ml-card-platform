# Line-by-Line Deep Dive: `ai-service/app/models/loader.py`

File: [loader.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/models/loader.py)

## 1. High-level overview

`loader.py` is the model registry bootstrap for ai-service.
It discovers `.pkl` artifacts, classifies them by naming convention, loads the newest valid versions, and exposes lookup helpers used by predictor endpoints.

Without this file, `/predict` has no models to execute.

## 2. File flow

1. initialize global registry state
2. optional bootstrap seed/training scripts in local dev
3. scan model directory for `.pkl`
4. load/classify each artifact
5. publish availability flag
6. provide getters (`get_model`, `get_model_by_type`)

## 3. Block-by-block explanation

### Lines 25-36: registry globals

State tracked:

- `model_registry[(tenantId, journey)]`
- `default_model`
- `shadow_model`
- `policy_model`
- `dropoff_model`
- version markers and `model_available`

Why global module state:
- loaded once on startup and reused per request for low latency.

### Lines 37-41: naming regexes

Patterns:

- `model_v{n}.pkl` (default action)
- `policy_model_v{n}.pkl`
- `dropoff_model_v{n}.pkl`
- `{tenant}_{journey}_model.pkl`

Why naming conventions matter:
- route prediction depends on automatic model type routing.

### Lines 43-50: `_should_bootstrap_models`

Reads `AI_MODEL_BOOTSTRAP` env and disables bootstrap under pytest by default.

Why:
- local convenience without contaminating deterministic tests.

### Lines 52-101: `_bootstrap_model_artifacts`

Runs helper scripts:

- `create_seed_model.py`
- `train_model.py`
- `train_policy_model.py`

Why this exists:
- local startup should still work even when model directory is empty.

Production caution:
- in strict production, pre-built artifacts should be deployed explicitly.

### Lines 103-107: `_scan_pkl_files`

Simple directory scan for `*.pkl`.

### Lines 109-181: `load_models`

Core lifecycle:

1. reset in-memory registry state
2. scan directory
3. optional bootstrap if empty
4. load each artifact via `_load_single`
5. retry bootstrap if default action model still missing
6. set `model_available`

Why reset first:
- guarantees deterministic registry after reload.

### Lines 183-241: `_load_single`

Classification logic:

- default model by highest version
- policy model by highest version
- dropoff model by highest version
- shadow model by fixed filename
- tenant+journey models by regex

If filename does not match known patterns:
- log warning and skip.

Why skip unknown artifacts:
- avoid accidental loading of unrelated pickle files.

### Lines 243-253: `get_model`

Returns tenant-specific model if present, otherwise falls back to default.

### Lines 255-273: `get_model_by_type`

Returns model by `metadata.model_type` with optimized shortcuts for dropoff/policy.

Why this method exists:
- policy and dropoff models are capability-specific and may not be tenant-bound.

## 4. Concepts explained

- `model registry`: in-memory dictionary that avoids disk access on every prediction.
- `bootstrap`: automatic artifact generation for dev environments.
- `fallback`: safe default when tenant model is unavailable.

## 5. Data flow walkthrough

Input:

- files in `MODEL_PATH`

Transform:

- filename classification -> `joblib.load` -> registry insertion

Output:

- ready-to-use models and availability flags consumed by predictor/router.

## 6. Hidden assumptions

1. file names follow conventions.
2. pickled model classes are compatible with runtime library versions.
3. model metadata contains expected keys (`model_type`, `model_version`) when needed.

## 7. Improvements

1. artifact signature validation before load.
2. explicit schema contract for metadata.
3. optional strict mode to reject unknown filenames instead of warning.

## 8. Beginner mistakes to avoid

1. renaming model files without updating conventions.
2. assuming tenant model load overrides policy/dropoff model routing.
3. relying on bootstrap in production clusters.

## 9. Mental model

This file is a warehouse receiving dock:

- reads package labels (filenames)
- sends each package to the correct shelf
- exposes a picker API for downstream workers

## 10. Simple analogy

A library catalog system:

- books are loaded once into shelves,
- shelves are grouped by category,
- when a reader asks for a book type, catalog returns the best available copy.
