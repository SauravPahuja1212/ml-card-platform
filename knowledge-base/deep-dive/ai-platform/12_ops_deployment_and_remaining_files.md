# 12 Ops, Deployment, and Remaining Files

This batch documents the remaining `ai-platform` files not fully covered in batches 09-11, with operations and deployment context.

## 1. Platform root files

| File | Purpose | Operational importance |
|---|---|---|
| [README.md](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/README.md) | Platform module overview and usage notes | Primary onboarding surface for engineers |
| [MLOPS_PLAYBOOK.md](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/MLOPS_PLAYBOOK.md) | Model lifecycle runbook and guardrail process | Promotion/rollback safety during retraining |
| [docker-compose.yml](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/docker-compose.yml) | Local multi-service stack wiring | Reproducible local integration testing |

## 2. Environment templates

| File | Purpose | Notes |
|---|---|---|
| [configs/local.env](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/configs/local.env) | Local defaults for gateway + ai-service + training | Keep secrets out of git-tracked template |
| [configs/dev.env](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/configs/dev.env) | Development environment template | Align with CI feature flags and model paths |
| [configs/qa.env](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/configs/qa.env) | QA/staging template | Used for rollout validation before prod |
| [configs/production.env](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/configs/production.env) | Production template | Strict secrets handling and immutable deploys |

## 3. Logical module placeholders

| File | Purpose | Why it still matters |
|---|---|---|
| [decision-engine/README.md](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/decision-engine/README.md) | Documents conceptual decision-engine boundary | Helps maintain decoupled architecture thinking |
| [experiments/README.md](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/experiments/README.md) | Experiment layer conceptual docs | Team alignment for A/B governance |
| [rule-engine/README.md](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/rule-engine/README.md) | Rule-engine conceptual docs | Guardrail-first mental model reference |
| [llm-service/README.md](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/llm-service/README.md) | Placeholder for future LLM augmentation service | Keeps extension path explicit |
| [utils/README.md](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/utils/README.md) | Utility module placeholder docs | Prevents ad-hoc utility sprawl |

## 4. Service packaging files

### 4.1 Gateway packaging

| File | Purpose |
|---|---|
| [gateway/Dockerfile](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/Dockerfile) | Gateway container image definition |
| [gateway/package.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/package.json) | Runtime/test dependency and script definitions |
| [gateway/package-lock.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/package-lock.json) | Deterministic Node dependency lockfile |

### 4.2 AI-service packaging (cross-reference)

| File | Purpose |
|---|---|
| [ai-service/Dockerfile](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/Dockerfile) | AI-service image definition |
| [ai-service/requirements.txt](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/requirements.txt) | Runtime Python dependencies |
| [ai-service/requirements-dev.txt](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/requirements-dev.txt) | Dev/test Python dependencies |

### 4.3 Training packaging (cross-reference)

| File | Purpose |
|---|---|
| [training/requirements.txt](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/requirements.txt) | Training runtime dependencies |
| [training/requirements-dev.txt](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/training/requirements-dev.txt) | Training test/dev dependencies |

## 5. Operations checklist tied to these files

1. Environment setup: copy the right `configs/*.env` template and inject secrets via secure store.
2. Local integration: run `docker-compose.yml` and verify `gateway`, `ai-service`, and Mongo health endpoints.
3. Model artifact path validation: confirm `MODEL_PATH` points to mounted artifact directory in all environments.
4. Reload pathway: verify ai-service model reload key is set and protected in non-local envs.
5. Rollback readiness: keep previous model artifacts available and retain previous image tags.

## 6. Why this matters

Production quality is not only model code. These files are the deployment contract that determines whether the platform behaves safely and reproducibly in each environment.
