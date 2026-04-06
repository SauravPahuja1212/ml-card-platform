# 10 AI Service Complete File Walkthrough

This batch covers all `ai-platform/ai-service/**` files.

## 1. Runtime map

```text
Gateway aiClient -> POST /predict (FastAPI)
  -> request schema validation
  -> predictor model routing
  -> typed PredictResponse
```

Deep line-by-line docs:

- [ai_service_loader.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/ai_service_loader.md)
- [ai_service_predictor.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/ai_service_predictor.md)

## 2. Core app files (`ai-service/app/**`)

| File | Purpose | Executes when | Key risk if changed incorrectly |
|---|---|---|---|
| [app/main.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/main.py) | FastAPI app + lifespan model loading + router mounting | Service startup | Models not loaded before traffic |
| [app/config.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/config.py) | Env config parsing and startup failure messaging | Import/startup | Silent misconfig if required envs not enforced |
| [app/logger.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/logger.py) | JSON structured logging + request context binding | Startup + per request | Weak observability or missing request correlation |
| [app/models/loader.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/models/loader.py) | Artifact discovery, registry, model availability | Startup + reload | Wrong model routing / missing artifacts |
| [app/models/predictor.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/models/predictor.py) | Inference logic for policy/action/dropoff + explainability | `/predict` calls | Feature drift, wrong action/risk outputs |
| [app/models/__init__.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/models/__init__.py) | Package marker | Import time | Minimal risk |
| [app/routers/predict.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/routers/predict.py) | `/predict` endpoint with latency log and model availability guard | Runtime inferencing | Returns inconsistent status/shape |
| [app/routers/health.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/routers/health.py) | liveness endpoint | Health checks | False positives in health probes |
| [app/routers/models.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/routers/models.py) | admin reload endpoint with key auth | Operations/reload | Unauthorized model reloads |
| [app/routers/__init__.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/routers/__init__.py) | Package marker | Import time | Minimal risk |
| [app/schemas/request.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/schemas/request.py) | Pydantic request contracts for context/policy fields | Request validation | Invalid requests reach predictor |
| [app/schemas/response.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/schemas/response.py) | Typed prediction response contract | Response serialization | Gateway compatibility breaks |
| [app/schemas/__init__.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/schemas/__init__.py) | Package marker | Import time | Minimal risk |
| [app/__init__.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/app/__init__.py) | Package marker | Import time | Minimal risk |

## 3. Service root files

| File | Purpose | Why it matters |
|---|---|---|
| [Dockerfile](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/Dockerfile) | Container build for ai-service | Reproducible deployment |
| [requirements.txt](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/requirements.txt) | Runtime dependencies | Predictor compatibility with model artifacts |
| [requirements-dev.txt](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/requirements-dev.txt) | Dev/test dependencies | Stable local testing |
| [pytest.ini](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/pytest.ini) | Pytest config | Repeatable tests |
| [conftest.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/conftest.py) | Shared test fixtures/hooks | Consistent unit tests |
| [create_seed_model.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/create_seed_model.py) | Bootstrap action model artifact | Fast local startup for demos |
| [train_model.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/train_model.py) | Bootstrap dropoff model artifact | Enables risk model routes |
| [train_policy_model.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/train_policy_model.py) | Bootstrap policy model artifact | Enables ML-first policy scoring |

## 4. AI-service tests

| File | Protected behavior |
|---|---|
| [tests/__init__.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/tests/__init__.py) | Package marker |
| [tests/test_config.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/tests/test_config.py) | Settings/env parsing behavior |
| [tests/test_loader.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/tests/test_loader.py) | Model loading/selection logic |
| [tests/test_predict.py](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/ai-service/tests/test_predict.py) | `/predict` contract and predictor behavior |

## 5. Why this matters

Gateway policy quality depends directly on ai-service model correctness and contract stability. Strong schema + loader + predictor discipline is the core of trustworthy AI behavior.
