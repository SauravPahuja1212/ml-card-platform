# 99 Full File Inventory and Ownership Map

This file lists all tracked source/config/docs files under `ai-platform/` (using `rg --files ai-platform`).

Total indexed files: **126**

| File | Classification | Why it exists |
|---|---|---|
| `ai-platform/MLOPS_PLAYBOOK.md` | Platform Documentation | Platform-level operational and architecture docs |
| `ai-platform/README.md` | Platform Documentation | Platform-level operational and architecture docs |
| `ai-platform/ai-service/Dockerfile` | Other | Miscellaneous |
| `ai-platform/ai-service/app/__init__.py` | AI Service Core | FastAPI bootstrap, config, and logging |
| `ai-platform/ai-service/app/config.py` | AI Service Core | FastAPI bootstrap, config, and logging |
| `ai-platform/ai-service/app/logger.py` | AI Service Core | FastAPI bootstrap, config, and logging |
| `ai-platform/ai-service/app/main.py` | AI Service Core | FastAPI bootstrap, config, and logging |
| `ai-platform/ai-service/app/models/__init__.py` | AI Service Model Runtime | Model registry and prediction logic |
| `ai-platform/ai-service/app/models/loader.py` | AI Service Model Runtime | Model registry and prediction logic |
| `ai-platform/ai-service/app/models/predictor.py` | AI Service Model Runtime | Model registry and prediction logic |
| `ai-platform/ai-service/app/routers/__init__.py` | AI Service Route | Inference/admin/health endpoints |
| `ai-platform/ai-service/app/routers/health.py` | AI Service Route | Inference/admin/health endpoints |
| `ai-platform/ai-service/app/routers/models.py` | AI Service Route | Inference/admin/health endpoints |
| `ai-platform/ai-service/app/routers/predict.py` | AI Service Route | Inference/admin/health endpoints |
| `ai-platform/ai-service/app/schemas/__init__.py` | AI Service Contract | Pydantic request/response schemas |
| `ai-platform/ai-service/app/schemas/request.py` | AI Service Contract | Pydantic request/response schemas |
| `ai-platform/ai-service/app/schemas/response.py` | AI Service Contract | Pydantic request/response schemas |
| `ai-platform/ai-service/conftest.py` | AI Service Tooling | Dependencies and test setup |
| `ai-platform/ai-service/create_seed_model.py` | AI Service Training Script | Local model artifact creation scripts |
| `ai-platform/ai-service/pytest.ini` | AI Service Tooling | Dependencies and test setup |
| `ai-platform/ai-service/requirements-dev.txt` | AI Service Tooling | Dependencies and test setup |
| `ai-platform/ai-service/requirements.txt` | AI Service Tooling | Dependencies and test setup |
| `ai-platform/ai-service/tests/__init__.py` | AI Service Tests | Inference and loader behavior tests |
| `ai-platform/ai-service/tests/test_config.py` | AI Service Tests | Inference and loader behavior tests |
| `ai-platform/ai-service/tests/test_loader.py` | AI Service Tests | Inference and loader behavior tests |
| `ai-platform/ai-service/tests/test_predict.py` | AI Service Tests | Inference and loader behavior tests |
| `ai-platform/ai-service/train_model.py` | AI Service Training Script | Local model artifact creation scripts |
| `ai-platform/ai-service/train_policy_model.py` | AI Service Training Script | Local model artifact creation scripts |
| `ai-platform/configs/dev.env` | Environment Config | Per-environment runtime variable templates |
| `ai-platform/configs/local.env` | Environment Config | Per-environment runtime variable templates |
| `ai-platform/configs/production.env` | Environment Config | Per-environment runtime variable templates |
| `ai-platform/configs/qa.env` | Environment Config | Per-environment runtime variable templates |
| `ai-platform/decision-engine/README.md` | Module Placeholder Doc | Architecture placeholder/readme for logical module |
| `ai-platform/docker-compose.yml` | Compose Orchestration | Local multi-service stack orchestration |
| `ai-platform/experiments/README.md` | Module Placeholder Doc | Architecture placeholder/readme for logical module |
| `ai-platform/feature-builder/feature_spec.json` | Feature Builder Core | Shared feature spec and Node implementation |
| `ai-platform/feature-builder/index.js` | Feature Builder Core | Shared feature spec and Node implementation |
| `ai-platform/feature-builder/python/__init__.py` | Feature Builder Python | Training/inference Python feature parity |
| `ai-platform/feature-builder/python/feature_builder.py` | Feature Builder Python | Training/inference Python feature parity |
| `ai-platform/gateway/Dockerfile` | Containerization | Gateway container build instructions |
| `ai-platform/gateway/config/capabilities/default.json` | Gateway Config | Tenant/market rules, capabilities, experiments, tooltips |
| `ai-platform/gateway/config/capabilities/tenant-uk-bank.json` | Gateway Config | Tenant/market rules, capabilities, experiments, tooltips |
| `ai-platform/gateway/config/capabilities/tenant-uk.json` | Gateway Config | Tenant/market rules, capabilities, experiments, tooltips |
| `ai-platform/gateway/config/experiments/default.json` | Gateway Config | Tenant/market rules, capabilities, experiments, tooltips |
| `ai-platform/gateway/config/experiments/tenant-uk-bank.json` | Gateway Config | Tenant/market rules, capabilities, experiments, tooltips |
| `ai-platform/gateway/config/rules/default.json` | Gateway Config | Tenant/market rules, capabilities, experiments, tooltips |
| `ai-platform/gateway/config/rules/tenant-uk-bank.json` | Gateway Config | Tenant/market rules, capabilities, experiments, tooltips |
| `ai-platform/gateway/config/tooltips/default.json` | Gateway Config | Tenant/market rules, capabilities, experiments, tooltips |
| `ai-platform/gateway/config/tooltips/tenant-uk-bank.json` | Gateway Config | Tenant/market rules, capabilities, experiments, tooltips |
| `ai-platform/gateway/package-lock.json` | Other | Miscellaneous |
| `ai-platform/gateway/package.json` | Other | Miscellaneous |
| `ai-platform/gateway/src/config.js` | Gateway Core | Gateway runtime bootstrap/config |
| `ai-platform/gateway/src/db/mongo.js` | Data Access | Mongo connectivity and DB lifecycle |
| `ai-platform/gateway/src/middleware/logger.js` | Middleware | Cross-cutting concerns (auth, logging, request id) |
| `ai-platform/gateway/src/middleware/requestId.js` | Middleware | Cross-cutting concerns (auth, logging, request id) |
| `ai-platform/gateway/src/middleware/tenantAuth.js` | Middleware | Cross-cutting concerns (auth, logging, request id) |
| `ai-platform/gateway/src/pipeline/featureBuilder.js` | Gateway Pipeline | Feature build and decision orchestration path |
| `ai-platform/gateway/src/pipeline/featureBuilderFallback.js` | Gateway Pipeline | Feature build and decision orchestration path |
| `ai-platform/gateway/src/pipeline/pipelineOrchestrator.js` | Gateway Pipeline | Feature build and decision orchestration path |
| `ai-platform/gateway/src/routes/analytics.js` | Gateway Route | HTTP endpoint handling and request/response flow |
| `ai-platform/gateway/src/routes/decision.js` | Gateway Route | HTTP endpoint handling and request/response flow |
| `ai-platform/gateway/src/routes/events.js` | Gateway Route | HTTP endpoint handling and request/response flow |
| `ai-platform/gateway/src/routes/health.js` | Gateway Route | HTTP endpoint handling and request/response flow |
| `ai-platform/gateway/src/rules/conditionEvaluator.js` | Rule Engine | Rule evaluation, conditions, overrides, and scope safety |
| `ai-platform/gateway/src/rules/defaultRules.js` | Rule Engine | Rule evaluation, conditions, overrides, and scope safety |
| `ai-platform/gateway/src/rules/overrideEngine.js` | Rule Engine | Rule evaluation, conditions, overrides, and scope safety |
| `ai-platform/gateway/src/rules/ruleEngine.js` | Rule Engine | Rule evaluation, conditions, overrides, and scope safety |
| `ai-platform/gateway/src/rules/scopeValidator.js` | Rule Engine | Rule evaluation, conditions, overrides, and scope safety |
| `ai-platform/gateway/src/server.js` | Gateway Core | Gateway runtime bootstrap/config |
| `ai-platform/gateway/src/services/aiClient.js` | Gateway Service | Business service logic (ML client, persistence, policy, telemetry) |
| `ai-platform/gateway/src/services/configLoader.js` | Gateway Service | Business service logic (ML client, persistence, policy, telemetry) |
| `ai-platform/gateway/src/services/decisionService.js` | Gateway Service | Business service logic (ML client, persistence, policy, telemetry) |
| `ai-platform/gateway/src/services/eventService.js` | Gateway Service | Business service logic (ML client, persistence, policy, telemetry) |
| `ai-platform/gateway/src/services/experimentService.js` | Gateway Service | Business service logic (ML client, persistence, policy, telemetry) |
| `ai-platform/gateway/src/services/mlDecisionPolicy.js` | Gateway Service | Business service logic (ML client, persistence, policy, telemetry) |
| `ai-platform/gateway/src/services/preAcquisitionService.js` | Gateway Service | Business service logic (ML client, persistence, policy, telemetry) |
| `ai-platform/gateway/src/services/tooltipService.js` | Gateway Service | Business service logic (ML client, persistence, policy, telemetry) |
| `ai-platform/gateway/src/validators/decisionSchema.js` | Request Validation | Ajv schemas for API contracts |
| `ai-platform/gateway/src/validators/eventSchema.js` | Request Validation | Ajv schemas for API contracts |
| `ai-platform/gateway/tests/properties/configLoader.property.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/properties/events.property.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/properties/experimentService.property.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/properties/pipeline.property.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/properties/requestId.property.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/properties/ruleEngine.property.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/properties/tooltipService.property.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/properties/validation.property.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/analytics.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/conditionEvaluator.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/config.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/configLoader.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/decision.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/decisionService.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/events.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/experimentService.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/featureBuilder.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/health.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/mlDecisionPolicy.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/pipelineOrchestrator.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/preAcquisitionService.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/ruleEngine.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/ruleEngineScope.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/scopeValidator.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/tenantAuth.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/gateway/tests/unit/tooltipService.test.js` | Gateway Tests | Unit/property tests for gateway behavior and invariants |
| `ai-platform/llm-service/README.md` | Module Placeholder Doc | Architecture placeholder/readme for logical module |
| `ai-platform/rule-engine/README.md` | Module Placeholder Doc | Architecture placeholder/readme for logical module |
| `ai-platform/training/config/__init__.py` | Training Config | Environment settings for training jobs |
| `ai-platform/training/config/settings.py` | Training Config | Environment settings for training jobs |
| `ai-platform/training/conftest.py` | Training Tooling | Dependencies and pytest setup |
| `ai-platform/training/continuous_retrain.py` | Training Job | Model training/retraining/data seeding scripts |
| `ai-platform/training/pipeline/__init__.py` | Training Pipeline | Fetch -> feature engineering -> train -> export modules |
| `ai-platform/training/pipeline/exporter.py` | Training Pipeline | Fetch -> feature engineering -> train -> export modules |
| `ai-platform/training/pipeline/features.py` | Training Pipeline | Fetch -> feature engineering -> train -> export modules |
| `ai-platform/training/pipeline/fetch.py` | Training Pipeline | Fetch -> feature engineering -> train -> export modules |
| `ai-platform/training/pipeline/trainer.py` | Training Pipeline | Fetch -> feature engineering -> train -> export modules |
| `ai-platform/training/requirements-dev.txt` | Training Tooling | Dependencies and pytest setup |
| `ai-platform/training/requirements.txt` | Training Tooling | Dependencies and pytest setup |
| `ai-platform/training/seed_demo_training_data.py` | Training Job | Model training/retraining/data seeding scripts |
| `ai-platform/training/synthetic_train.py` | Training Job | Model training/retraining/data seeding scripts |
| `ai-platform/training/tests/__init__.py` | Training Tests | Feature and CLI regression tests |
| `ai-platform/training/tests/test_pipeline.py` | Training Tests | Feature and CLI regression tests |
| `ai-platform/training/tests/test_train_cli.py` | Training Tests | Feature and CLI regression tests |
| `ai-platform/training/train.py` | Training Job | Model training/retraining/data seeding scripts |
| `ai-platform/training/train_policy_from_decisions.py` | Training Job | Model training/retraining/data seeding scripts |
| `ai-platform/utils/README.md` | Module Placeholder Doc | Architecture placeholder/readme for logical module |