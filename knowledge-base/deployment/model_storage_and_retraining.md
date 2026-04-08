# Model Storage and Retraining Setup

## Purpose

Make model location, versioning, training, and retraining operations explicit for all environments.

## Where models live

## Local/dev (current repo default)

- AI service runtime model directory: `MODEL_PATH=/models`
- Config source: `ai-platform/configs/*.env`
- AI service loads `.json` model artifacts from `MODEL_PATH` at startup.

Important local behavior:

- Docker image build bootstraps seed artifacts into `/models`.
- If no model exists, loader can bootstrap known defaults.
- In compose default, `/models` is container-local (not persistent volume-mounted).

## Repository artifact location (training outputs)

- Local script outputs often target `ai-platform/models/`.
- Versioned artifact examples:
  - `model_v1.json`
  - `dropoff_model_v1.json`
  - `policy_model_v1.json`
  - `policy_model_v2.json`

## Cloud/on-prem recommendation

Use a central artifact store and promote by version:

- AWS: `s3://<bucket>/ai-platform/models/<env>/<model_family>/<version>/...`
- GCP: `gs://<bucket>/ai-platform/models/<env>/<model_family>/<version>/...`
- On-prem: internal object/file store with immutable version paths

Do not overwrite active artifacts in-place.

## Training setup

## Training entry points in this repo

- `ai-platform/ai-service-java/src/main/java/com/amex/aiplatform/aiservice/training/TrainModelsCli.java`
- `ai-platform/ai-service-java/src/main/java/com/amex/aiplatform/aiservice/training/ModelTrainerService.java`
- `POST /admin/models/retrain` (service endpoint for train + persist + reload)

## Example local commands

```bash
# offline baseline training via Java CLI
cd ai-platform/ai-service-java
mvn -DskipTests package
java -cp target/ai-service-java-1.0.0.jar com.amex.aiplatform.aiservice.training.TrainModelsCli \
  --model-path ../models \
  --rows 2400 \
  --policy-contexts 1400 \
  --seed 42

# online retrain through service API (docker compose)
cd ../..
docker compose -f ai-platform/docker-compose.yml exec -T gateway \
  node -e "fetch('http://ai-service:8080/admin/models/retrain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rows:3000,policy_contexts:1800,seed:42})}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
```

## Retraining setup (continuous)

`/admin/models/retrain` supports threshold/schedule-based retraining orchestration from external jobs.

Typical job behavior:

1. read event count from MongoDB
2. if threshold met, train next version
3. optionally trigger ai-service model reload endpoint

Example:

```bash
docker compose -f ai-platform/docker-compose.yml exec -T gateway \
  node -e "fetch('http://ai-service:8080/admin/models/retrain',{method:'POST',headers:{'Content-Type':'application/json','X-Model-Reload-Key':'<MODEL_RELOAD_KEY>'},body:JSON.stringify({rows:3000,policy_contexts:1800,seed:42})}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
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
