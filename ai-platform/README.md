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

### Guardrails

- phase constraints (`pre_form`, `in_form`)
- scope constraints (`FIELD|SECTION|PAGE|GLOBAL`)
- attention budget and cooldown
- unknown actions safely ignored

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
- `training/synthetic_train.py`
- `training/continuous_retrain.py`
- `training/train_policy_from_decisions.py`

Expected lifecycle:

1. train candidate
2. evaluate
3. save versioned artifact
4. deploy shadow/hybrid
5. promote or rollback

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
