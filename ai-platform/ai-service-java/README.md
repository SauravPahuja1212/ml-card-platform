# AI Service Java (Pure Java ML Runtime)

`ai-service-java` replaces the prior Python model service with a pure Java runtime and Java-native model training (Smile ML).

## What it provides

- `POST /predict` for action, abandonment, and policy scoring
- `GET /health`
- `GET /health/ready`
- `POST /admin/models/reload`
- `POST /admin/models/retrain`
- `GET /admin/models/registry`
- `POST /admin/models/validate`
- `POST /admin/models/promote`
- `POST /admin/models/rollback`

## Model artifacts (JSON)

Artifacts are stored in `MODEL_PATH` (default `/models`):

- `model_v{N}.json` (default action model)
- `dropoff_model_v{N}.json` (binary drop-off model)
- `policy_model_v{N}.json` (expected reward policy model)
- `model_registry.json` (champion/challenger pointers per family)
- `{tenantId}_{journey}_model.json` (tenant/journey override)
- `model_shadow.json` (optional shadow action model)

If no models exist and bootstrap is enabled, the service trains and writes default artifacts automatically.

## Local run

```bash
cd ai-platform/ai-service-java
mvn test
mvn spring-boot:run
```

Environment variables:

- `PORT` (default `8080`)
- `MODEL_PATH` (default `/models`)
- `MODEL_RELOAD_KEY` (optional)
- `AI_MODEL_BOOTSTRAP` (default `true`)
- `AI_BOOTSTRAP_ROWS` (default `2400`)
- `AI_BOOTSTRAP_POLICY_CONTEXTS` (default `1400`)
- `AI_ENABLE_REAL_TRAINING` (default `true`)
- `AI_TRAINING_MONGO_URI` (optional, enables real-data training source)
- `AI_TRAINING_MONGO_DATABASE` (default `ai-platform`)
- `AI_MIN_REAL_ROWS` (default `600`)
- `AI_MIN_REAL_POLICY_ROWS` (default `400`)
- `AI_TRAINING_LOOKBACK_DAYS` (default `30`)
- `AI_MODEL_REGISTRY_FILE` (default `model_registry.json`)
- `AI_PROMOTION_MAX_REGRESSION` (default `0.06`)
- `AI_MIN_ACTION_ACCURACY` (default `0.58`)
- `AI_MIN_ACTION_MACRO_F1` (default `0.52`)
- `AI_MAX_ACTION_LOG_LOSS` (default `1.2`)
- `AI_MIN_DROPOFF_AUC` (default `0.60`)
- `AI_MAX_DROPOFF_BRIER` (default `0.28`)
- `AI_MIN_POLICY_R2` (default `0.0`)
- `AI_MAX_POLICY_RMSE` (default `0.36`)
- `AI_MAX_SEGMENT_GAP` (default `0.25`)

## Champion/challenger workflow

1. Retrain challenger:

```bash
curl -X POST http://localhost:8080/admin/models/retrain \
  -H 'Content-Type: application/json' \
  -d '{"rows":3000,"policy_contexts":1800,"seed":42,"promote":false}'
```

2. Inspect registry:

```bash
curl http://localhost:8080/admin/models/registry
```

3. Validate challenger against quality gates:

```bash
curl -X POST http://localhost:8080/admin/models/validate \
  -H 'Content-Type: application/json' \
  -d '{"family":"action"}'
```

4. Promote validated challenger:

```bash
curl -X POST http://localhost:8080/admin/models/promote \
  -H 'Content-Type: application/json' \
  -d '{"family":"action"}'
```

5. Rollback if needed:

```bash
curl -X POST http://localhost:8080/admin/models/rollback \
  -H 'Content-Type: application/json' \
  -d '{"family":"action"}'
```

Gate checks include threshold checks, champion-regression checks, and segment-gap checks.

## Offline training CLI

Build and run:

```bash
cd ai-platform/ai-service-java
mvn -DskipTests package
java -cp target/ai-service-java-1.0.0.jar com.amex.aiplatform.aiservice.training.TrainModelsCli \
  --model-path ../models \
  --rows 3000 \
  --policy-contexts 1800 \
  --seed 42
```

## Tests and coverage

Run tests with coverage report:

```bash
cd ai-platform/ai-service-java
mvn test
```

Coverage output:

- `target/site/jacoco/index.html`
- `target/site/jacoco/jacoco.xml`
