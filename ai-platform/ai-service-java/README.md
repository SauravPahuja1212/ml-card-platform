# AI Service Java (Pure Java ML Runtime)

`ai-service-java` replaces the prior Python model service with a pure Java runtime and Java-native model training.

## What it provides

- `POST /predict` for action, abandonment, and policy scoring
- `GET /health`
- `POST /admin/models/reload`
- `POST /admin/models/retrain`

## Model artifacts (JSON)

Artifacts are stored in `MODEL_PATH` (default `/models`):

- `model_v{N}.json` (default action model)
- `dropoff_model_v{N}.json` (binary drop-off model)
- `policy_model_v{N}.json` (expected reward policy model)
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
