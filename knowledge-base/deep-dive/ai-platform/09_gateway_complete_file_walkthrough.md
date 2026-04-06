# 09 Gateway Complete File Walkthrough

This batch covers every gateway file and explains where it executes, what it protects, and what can break if modified.

## 1. Runtime map

Gateway runtime path:

```text
POST /decision or /events
 -> middleware (requestId, auth, logger)
 -> validator (Ajv)
 -> route handler
 -> services/pipeline/rules
 -> Mongo persistence
 -> response
```

Critical line-by-line deep dives:

- [gateway_decision_route.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/gateway_decision_route.md)
- [gateway_pipeline_orchestrator.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/gateway_pipeline_orchestrator.md)
- [gateway_ml_decision_policy.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/gateway_ml_decision_policy.md)
- [gateway_pre_acquisition_service.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/gateway_pre_acquisition_service.md)
- [gateway_event_service.md](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deep-dive/ai-platform/line-by-line/gateway_event_service.md)

## 2. Source files (`gateway/src/**`)

| File | Purpose | Executes when | Key risk if changed incorrectly |
|---|---|---|---|
| [server.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/server.js) | Fastify boot, plugin order, route registration | Service startup | Wrong plugin order can break auth/request tracing |
| [config.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/config.js) | Required env validation and immutable config | Startup import time | Missing env checks can cause partial runtime failures |
| [db/mongo.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/db/mongo.js) | Mongo connect/retry/get/close | Startup + every DB operation | Bad retry/URI parsing can cause cascading outages |
| [middleware/requestId.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/middleware/requestId.js) | Adds request correlation id | Every request | Lost request IDs reduces observability/debuggability |
| [middleware/tenantAuth.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/middleware/tenantAuth.js) | API key + tenant header/body match checks | Every protected request | Tenant isolation/compliance breach |
| [middleware/logger.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/middleware/logger.js) | Structured logging + PII masking helper | Global logger use | PII leakage or insufficient production log level |
| [validators/decisionSchema.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/validators/decisionSchema.js) | `/decision` payload schema | Before decision pipeline | Invalid contexts reach ML/rules |
| [validators/eventSchema.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/validators/eventSchema.js) | `/events` payload schema | Before event writes | Training data corruption through bad payloads |
| [routes/decision.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/routes/decision.js) | Main decision boundary route | POST `/decision` | Scope safety, compliance, persistence regressions |
| [routes/events.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/routes/events.js) | Event ingestion and outcome update trigger | POST `/events` | Label/outcome loop breaks if updates fail silently |
| [routes/analytics.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/routes/analytics.js) | Summary/uplift analytics endpoints | GET analytics endpoints | Wrong aggregation misleads demo and leadership metrics |
| [routes/health.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/routes/health.js) | Health endpoint with DB ping | GET `/health` | False healthy signal if DB checks removed |
| [pipeline/featureBuilder.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/pipeline/featureBuilder.js) | Shared feature builder bridge + fallback | Every decision request | Train/inference mismatch and model instability |
| [pipeline/featureBuilderFallback.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/pipeline/featureBuilderFallback.js) | Container-safe local feature builder parity | Used when monorepo builder unavailable | Drift from shared feature spec |
| [pipeline/pipelineOrchestrator.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/pipeline/pipelineOrchestrator.js) | End-to-end action orchestration | Every decision | Wrong arbitration can spam hints or break contracts |
| [rules/scopeValidator.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/rules/scopeValidator.js) | Scope schema + matching + post-check | Rule eval + response validation | Cross-field leakage and invalid decisions |
| [rules/conditionEvaluator.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/rules/conditionEvaluator.js) | Condition operator evaluation | Rule evaluation | Rules fire incorrectly on bad operator handling |
| [rules/ruleEngine.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/rules/ruleEngine.js) | Rule filtering, priority, matching | Decision path after model scoring | Deterministic guardrails fail |
| [rules/defaultRules.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/rules/defaultRules.js) | Legacy fallback scenario rules | Override engine path | Unexpected default overrides |
| [rules/overrideEngine.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/rules/overrideEngine.js) | Env-driven override parser/executor | Legacy fallback path | Unsafe `new Function` usage if not controlled |
| [services/aiClient.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/services/aiClient.js) | HTTP client to ai-service with timeout | Every model/policy scoring call | Hanging requests, retry storms, poor error handling |
| [services/configLoader.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/services/configLoader.js) | Tenant config loading + cache | Rule/tooltip/experiment/capability fetch | Wrong cache invalidation causes stale rollout behavior |
| [services/decisionService.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/services/decisionService.js) | Decision logging, outcome updates, intervention stats | Decision/event routes | Broken reward feedback loop for policy learning |
| [services/eventService.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/services/eventService.js) | Event canonicalization + label derivation + insert | `/events` | Training labels and data quality degradation |
| [services/experimentService.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/services/experimentService.js) | Deterministic variant assignment | Decision routing with experiments | Variant instability invalidates A/B attribution |
| [services/tooltipService.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/services/tooltipService.js) | Tooltip message resolution with field-safe check | Rule-driven tooltip action | Wrong field tooltip can leak across fields |
| [services/mlDecisionPolicy.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/services/mlDecisionPolicy.js) | ML-first policy selection with guardrails | Pre-acq + auto routing | Unsafe or noisy interventions |
| [services/preAcquisitionService.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/services/preAcquisitionService.js) | Card-fit + abandonment + quality deterministic logic | Pre-acquisition decision types + fallback | Unrealistic/early interventions and weak demo confidence |

## 3. Tenant config files (`gateway/config/**`)

| File | Purpose | Operator guidance |
|---|---|---|
| [capabilities/default.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/config/capabilities/default.json) | Global defaults for policy, thresholds, attention budget | Start here for system-wide safety baselines |
| [capabilities/tenant-uk.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/config/capabilities/tenant-uk.json) | UK market capability overrides | Tune rollout and messages market-locally |
| [capabilities/tenant-uk-bank.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/config/capabilities/tenant-uk-bank.json) | Bank-specific UK overrides | Use as pilot market override pattern |
| [experiments/default.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/config/experiments/default.json) | Default experiment definitions | Keep distributions summing to 100 |
| [experiments/tenant-uk-bank.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/config/experiments/tenant-uk-bank.json) | Tenant-specific experiments | Use deterministic variant strategy |
| [rules/default.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/config/rules/default.json) | Global fallback rules | Treat rules as guardrails, not primary policy |
| [rules/tenant-uk-bank.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/config/rules/tenant-uk-bank.json) | Market-specific rule overrides | Validate scope blocks on every new rule |
| [tooltips/default.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/config/tooltips/default.json) | Global tooltip catalog | Maintain locale keys and field-safe mapping |
| [tooltips/tenant-uk-bank.json](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/config/tooltips/tenant-uk-bank.json) | Tenant-specific message override | Use for market tone without code changes |

## 4. Gateway tests (`gateway/tests/**`)

### 4.1 Property tests

| File | Invariant protected |
|---|---|
| [configLoader.property.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/properties/configLoader.property.test.js) | Config resolution and fallback invariants |
| [events.property.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/properties/events.property.test.js) | Event normalization/persistence shape robustness |
| [experimentService.property.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/properties/experimentService.property.test.js) | Deterministic variant assignment behavior |
| [pipeline.property.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/properties/pipeline.property.test.js) | Pipeline output safety under varied inputs |
| [requestId.property.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/properties/requestId.property.test.js) | Request ID uniqueness and presence |
| [ruleEngine.property.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/properties/ruleEngine.property.test.js) | Rule filtering and priority determinism |
| [tooltipService.property.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/properties/tooltipService.property.test.js) | Tooltip resolution fallback invariants |
| [validation.property.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/properties/validation.property.test.js) | Request schema acceptance/rejection boundaries |

### 4.2 Unit tests

| File | Main behavior validated |
|---|---|
| [analytics.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/analytics.test.js) | Analytics summary/uplift response correctness |
| [conditionEvaluator.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/conditionEvaluator.test.js) | Condition operator behavior |
| [config.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/config.test.js) | Env validation and config parsing |
| [configLoader.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/configLoader.test.js) | Tenant/default config loading and cache behavior |
| [decision.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/decision.test.js) | Decision route status and response contract |
| [decisionService.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/decisionService.test.js) | Decision persistence, reward update, intervention stats |
| [events.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/events.test.js) | Event route validation and persistence behavior |
| [experimentService.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/experimentService.test.js) | Variant assignment and config validation |
| [featureBuilder.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/featureBuilder.test.js) | Feature map/vector consistency |
| [health.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/health.test.js) | Health endpoint success/failure paths |
| [mlDecisionPolicy.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/mlDecisionPolicy.test.js) | ML-first policy rollout/guardrail behavior |
| [pipelineOrchestrator.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/pipelineOrchestrator.test.js) | End-to-end arbitration logic |
| [preAcquisitionService.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/preAcquisitionService.test.js) | Card-fit/abandonment/quality fallback logic |
| [ruleEngine.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/ruleEngine.test.js) | Rule matching and priority |
| [ruleEngineScope.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/ruleEngineScope.test.js) | Scope matching and isolation |
| [scopeValidator.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/scopeValidator.test.js) | Scope schema and matcher contracts |
| [tenantAuth.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/tenantAuth.test.js) | Auth header and tenant matching behavior |
| [tooltipService.test.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/tests/unit/tooltipService.test.js) | Tooltip localization and field-safe gating |

## 5. Why this matters

Gateway is the strict contract boundary for every app using the SDK. If gateway safety and observability are strong, market rollout stays low-risk even as models evolve.
