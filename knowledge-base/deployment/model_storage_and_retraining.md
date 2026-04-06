# Model Storage and Retraining Setup

## Purpose

Make model location, versioning, training, and retraining operations explicit for all environments.

## Where models live

## Local/dev (current repo default)

- AI service runtime model directory: `MODEL_PATH=/models`
- Config source: `ai-platform/configs/*.env`
- AI service loads `.pkl` files from `MODEL_PATH` at startup.

Important local behavior:

- Docker image build bootstraps seed artifacts into `/models`.
- If no model exists, loader can bootstrap known defaults.
- In compose default, `/models` is container-local (not persistent volume-mounted).

## Repository artifact location (training outputs)

- Local script outputs often target `ai-platform/models/`.
- Versioned artifact examples:
  - `model_v1.pkl`
  - `dropoff_model_v1.pkl`
  - `policy_model_v1.pkl`
  - `policy_model_v2.pkl`

## Cloud/on-prem recommendation

Use a central artifact store and promote by version:

- AWS: `s3://<bucket>/ai-platform/models/<env>/<model_family>/<version>/...`
- GCP: `gs://<bucket>/ai-platform/models/<env>/<model_family>/<version>/...`
- On-prem: internal object/file store with immutable version paths

Do not overwrite active artifacts in-place.

## Training setup

## Training scripts in this repo

- `ai-platform/ai-service/train_model.py`
- `ai-platform/ai-service/train_policy_model.py`
- `ai-platform/training/synthetic_train.py`
- `ai-platform/training/train_policy_from_decisions.py`
- `ai-platform/training/continuous_retrain.py`

## Example local commands

```bash
# synthetic baseline training
cd ai-platform
python3 training/synthetic_train.py --rows 1200 --model-version 2 --model-dir models

# policy reward model from decision logs
python3 training/train_policy_from_decisions.py \
  --mongo-uri mongodb://localhost:27017/ai-platform \
  --journey card-application \
  --min-rows 500 \
  --model-dir models
```

## Retraining setup (continuous)

`continuous_retrain.py` supports threshold-based retraining.

Typical job behavior:

1. read event count from MongoDB
2. if threshold met, train next version
3. optionally trigger ai-service model reload endpoint

Example:

```bash
cd ai-platform
python3 training/continuous_retrain.py \
  --journey card-application \
  --threshold 200 \
  --rows 1200 \
  --model-dir /models \
  --mongo-uri mongodb://mongodb:27017/ai-platform \
  --reload-url http://ai-service:8000/admin/models/reload \
  --reload-key <MODEL_RELOAD_KEY>
```

## Model reload and promotion

## Runtime reload endpoint

- Endpoint: `POST /admin/models/reload`
- Header: `X-Model-Reload-Key` (if configured)
- Service re-scans `MODEL_PATH` and updates loaded models.

## Promotion workflow

1. train candidate artifact
2. evaluate offline metrics + checks
3. stage in shadow/hybrid traffic
4. promote as champion
5. keep previous champion for rollback

## Rollback workflow

1. switch pointer/version to previous artifact
2. trigger model reload
3. verify latency + decision mix + business KPIs

## Scheduler recommendation

Run retraining as a scheduled job:

- AWS: EventBridge Scheduler + ECS/Lambda job
- GCP: Cloud Scheduler + Cloud Run job
- On-prem: cron/K8s CronJob

Always emit logs and metrics for:

- rows processed
- trained version
- evaluation summary
- reload status

## Environment variables to wire

Required/important variables:

- `MODEL_PATH`
- `MONGODB_URI`
- `AI_MODEL_RELOAD_URL` (for training jobs)
- `MODEL_RELOAD_KEY` (for secured reload endpoint)

## Why this matters

Clear model storage and retraining operations are essential for reliable, auditable, and continuously improving AI behavior in production.
