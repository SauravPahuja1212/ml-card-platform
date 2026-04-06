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
  -> AI Service (FastAPI model serving)
```

## Repository modules

- `gateway/`: API ingress, orchestration, validation, persistence
- `ai-service/`: model loading, prediction, explainability, health/reload endpoints
- `feature-builder/`: deterministic shared feature logic (Node + Python)
- `training/`: retraining and policy-learning scripts
- `models/`: versioned model artifacts (`*.pkl`)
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
- ai-service inference path
- training pipelines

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

## Local run

```bash
cd ai-platform
docker compose up --build -d
curl http://localhost:3000/health
```

## API summary

- `POST /events`
- `POST /decision`
- `GET /analytics/summary`
- `GET /health`

Auth headers on protected routes:

- `X-Tenant-ID`
- `X-API-Key`

## Training and model lifecycle

Model scripts:

- `ai-service/train_model.py`
- `ai-service/train_policy_model.py`
- `training/continuous_retrain.py`
- `training/train_policy_from_decisions.py`

Expected lifecycle:

1. train candidate from real `decisions` outcomes (`outcome_metrics.reward`)
2. evaluate (`rows`, `mae`, `r2`, segment gap)
3. run promotion quality gates
4. promote to `policy_model_v{N}.pkl` only on pass
5. reload model in AI service (optional endpoint)
6. rollback via prior model version or kill switch

Example retraining command:

```bash
cd ai-platform/training
python continuous_retrain.py \
  --journey credit-card-application \
  --threshold 500 \
  --min-train-rows 700 \
  --min-r2 0.20 \
  --max-mae 0.16 \
  --max-segment-mae-gap 0.06
```

Seed local demo data before retraining:

```bash
python seed_demo_training_data.py \
  --mongo-uri mongodb://localhost:27017/ai-platform \
  --journey card-application \
  --rows 3000 \
  --clear-existing
```

From monorepo root, the same flow is available as:

```bash
make seed-local
make train-local
make reload-models
```

## Observability and operations

Track at minimum:

- latency (`gateway` + `ai-service`)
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
