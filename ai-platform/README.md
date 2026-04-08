# AI Platform (Sidecar Backend)

Backend sidecar for AI decisioning, independent of journey application business logic.

## Architecture

```text
SDK / Client
  -> Gateway (Fastify)
  -> Decision Pipeline
      -> Feature Builder
      -> ML Policy + Task Models
      -> Rule Engine Guardrails
      -> Experiment Layer
  -> Decision Response

Gateway
  -> MongoDB (events, decisions, outcomes)
  -> AI Service Java (Spring Boot model serving with Smile ML)
```

## Repository modules

- `gateway/`: API ingress, orchestration, validation, persistence
- `ai-service-java/`: pure Java model loading, prediction, retrain/reload endpoints
- `feature-builder/`: deterministic shared feature logic (Node + Java parity)
- `models/`: versioned model artifacts (`*.json`)
- `configs/`: environment configuration files

Logical architecture folders:

- `decision-engine/`
- `rule-engine/`
- `experiments/`
- `llm-service/` (extension slot)
- `utils/`

## Decisioning behavior

### Action space

- `SHOW_TOOLTIP`
- `MARK_OPTIONAL`
- `SHOW_NUDGE`
- `SHOW_CARD_FIT`
- `NONE` (normalized to `NO_ACTION` in response)

### Policy mode

`gateway/src/services/mlDecisionPolicy.js` supports:

- `mode=hybrid` (default): percentage-based traffic to ML-first policy
- `mode=ml_first`: policy always attempted
- `mode=rules_first`: policy bypassed
- explicit kill switch: `ml_first_policy.killSwitch=true`
- deterministic rollout controls: `ml_first_policy.rollout.percent`, `rollout.byMarket`, `rollout.byTenant`

### Guardrails

- phase constraints (`pre_form`, `in_form`)
- scope constraints (`FIELD|SECTION|PAGE|GLOBAL`)
- intervention eligibility (session age, progress, step, fields touched, keystrokes)
- attention budget and cooldown
- confidence calibration (`LOW|MEDIUM|HIGH`) with intervention gate at `HIGH` only
- unknown actions safely ignored
- rules act as guardrails in default mode (`rule_engine.guardrailOnly=true`)

## Event and label foundation

`POST /events` now normalizes all payloads into a canonical interaction record and stores both:

- original payload (`payload`)
- normalized interaction (`interaction`) + derived labels (`labels`)

Canonical interaction shape:

```json
{
  "session_id": "sess-123",
  "field": "annualIncome",
  "timestamp": "2026-04-06T12:00:00.000Z",
  "features": {
    "time_spent": 5200,
    "keystrokes": 8,
    "backspaces": 3,
    "focus_count": 2,
    "errors": 1
  },
  "action_shown": "SHOW_TOOLTIP",
  "action_dismissed": false,
  "action_accepted": true,
  "completed": true,
  "time_to_complete": 120
}
```

Derived labels include:

- `drop_off`
- `completion`
- `assist_success`
- `struggle`
- `smooth_completion`

Drop-off/completion labels are outcome-driven (completion/drop_off events), not heuristic thresholds.

## Shared feature builder

Feature logic is centralized in `feature-builder/` and used by:

- gateway inference path
- ai-service-java inference path
- Java training pipelines

Current feature version: `fb_v2`.

Includes:

- behavioral features (`typing_speed`, `error_ratio`, `hesitation_score`)
- contextual features (`phase_code`, `field_type_code`, `step_index`, `progress_ratio`)
- stability/switching features (`focus_switch_rate`, `stability_score`)
- input validation flags (`suspicious` / `outlier` warnings)

## Configuration

Config is JSON-driven per tenant with default fallback:

- `gateway/config/capabilities/*.json`
- `gateway/config/rules/*.json`
- `gateway/config/tooltips/*.json`
- `gateway/config/experiments/*.json`

Environment files:

- `configs/local.env`
- `configs/dev.env`
- `configs/qa.env`
- `configs/production.env`

Gateway runtime protection knobs:

- `AI_SERVICE_TIMEOUT_MS`
- `READINESS_REQUIRE_AI`
- `DECISION_RATE_LIMIT_MAX`
- `DECISION_RATE_LIMIT_WINDOW_MS`

## Local run

```bash
cd ai-platform
docker compose up --build -d
curl http://localhost:3000/health
```

## API summary

- `POST /events`
- `POST /decision`
- `GET /health/live`
- `GET /health/ready`
- `GET /analytics/summary`
- `GET /health`

Auth headers on protected routes:

- `X-Tenant-ID`
- `X-API-Key`

## Training and model lifecycle

Model training and reload operations:

- `POST /admin/models/retrain` (train + persist + reload)
- `POST /admin/models/reload` (reload from `MODEL_PATH`)
- `GET /admin/models/registry` (current champion/challenger state)
- `POST /admin/models/validate` (evaluate challenger against promotion gates)
- `POST /admin/models/promote` (promote challenger to champion per model family)
- `POST /admin/models/rollback` (rollback champion to previous per model family)
- Offline CLI: `com.amex.aiplatform.aiservice.training.TrainModelsCli`

Expected lifecycle:

1. train candidate from real `decisions` outcomes (`outcome_metrics.reward`)
2. persist new artifacts (`model_vN`, `dropoff_model_vN`, `policy_model_vN`)
3. register as `challenger` or `champion` based on retrain request (`promote=true|false`)
4. run promotion quality gates (quality + regression + segment-gap)
5. promote challenger with `/admin/models/promote`
6. rollback with `/admin/models/rollback` or capability kill switch

Example retraining command:

```bash
cd ai-platform
docker compose exec -T gateway node -e "fetch('http://ai-service:8080/admin/models/retrain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({rows:3000,policy_contexts:1800,seed:42,promote:false})}).then(async r=>{console.log(await r.text());process.exit(r.ok?0:1)})"
```

From monorepo root, the same flow is available as:

```bash
make seed-local
make train-local
make reload-models
```

### Real-data training mode

Enable real training corpus ingestion from Mongo decisions data:

- `AI_ENABLE_REAL_TRAINING=true`
- `AI_TRAINING_MONGO_URI=<mongo-uri>`
- `AI_TRAINING_MONGO_DATABASE=ai-platform`
- `AI_MIN_REAL_ROWS=600`
- `AI_MIN_REAL_POLICY_ROWS=400`
- `AI_TRAINING_LOOKBACK_DAYS=30`

If real rows are insufficient, training falls back to synthetic generation automatically.

### Promotion gate controls

Set these to tune promotion strictness:

- `AI_PROMOTION_MAX_REGRESSION`
- `AI_MIN_ACTION_ACCURACY`
- `AI_MIN_ACTION_MACRO_F1`
- `AI_MAX_ACTION_LOG_LOSS`
- `AI_MIN_DROPOFF_AUC`
- `AI_MAX_DROPOFF_BRIER`
- `AI_MIN_POLICY_R2`
- `AI_MAX_POLICY_RMSE`
- `AI_MAX_SEGMENT_GAP`

## Observability and operations

Track at minimum:

- latency (`gateway` + `ai-service-java`)
- error rates
- intervention rates
- model score distribution
- conversion/drop-off by variant

## Deployment guidance

See:

- [Deployment Overview](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deployment/deployment_overview.md)
- [AWS Deployment](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deployment/aws_deployment.md)
- [GCP Deployment](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deployment/gcp_deployment.md)
- [On-Prem Deployment](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deployment/on_prem_deployment.md)

## Related docs

- [Architecture](/Users/sauravpahuja/Documents/ML-Card-Proj/ARCHITECTURE.md)
- [Decision Policy](/Users/sauravpahuja/Documents/ML-Card-Proj/DECISION_POLICY.md)
- [MLOps Playbook](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/MLOPS_PLAYBOOK.md)
