# 02 Gateway Runtime (Block-by-Block Teaching)

This batch covers runtime code under:

- `ai-platform/gateway/src/**`

Goal: understand exactly how a request becomes a safe decision, and how telemetry is persisted.

---

## A. Boot and infrastructure files

### File: `/ai-platform/gateway/src/server.js`

#### Purpose
Builds the Fastify app, attaches middleware/plugins/routes, and exposes startup wiring.

#### Block-by-block explanation

1. **Imports block**
- Loads Fastify and internal plugins/routes.
- Why: keep startup composition explicit and testable.
- If removed: route registration fails; app cannot start.

2. **`buildServer()` function**
- Instantiates app with logger settings.
- Registers middleware in order (request id, auth, routes).
- Why order matters: request id should exist before logs; auth should run before protected handlers.
- If changed incorrectly: inconsistent tracing and possible auth bypass.

3. **Export block**
- Exports builder for tests and runtime entry.
- Why: unit tests can spin isolated app instances.

### File: `/ai-platform/gateway/src/config.js`

#### Purpose
Reads env/config defaults for gateway runtime (ports, DB URI, AI service URL, auth).

#### Why it exists
Avoids hardcoding deployment-specific values in source files.

### File: `/ai-platform/gateway/src/db/mongo.js`

#### Purpose
Single Mongo connection manager.

#### Important behavior
- `connectDb()` connects once.
- `getDb()` returns active db handle.
- `closeDb()` closes cleanly.

#### Why this design
Opening a new Mongo client per request is slow and can exhaust sockets.

---

## B. Middleware (cross-cutting concerns)

### File: `/ai-platform/gateway/src/middleware/requestId.js`

- Adds or normalizes request IDs for traceability.
- Why: every decision/event log should be correlated across services.

### File: `/ai-platform/gateway/src/middleware/tenantAuth.js`

- Validates `X-Tenant-ID` and `X-API-Key`.
- Why: prevent cross-tenant access and unauthenticated writes.

### File: `/ai-platform/gateway/src/middleware/logger.js`

- Structured logging utilities.
- Why: machine-parsable logs for observability dashboards.

---

## C. Request validation

### File: `/ai-platform/gateway/src/validators/decisionSchema.js`

#### What it does
Validates incoming `/decision` body with Ajv.

#### Critical lines/blocks

1. **`required` context fields**
- `time_spent`, `keystrokes`, `backspaces`, `focus_count`.
- Why: model and heuristics depend on these minimum signals.

2. **Scope schema (`FIELD|SECTION|PAGE|GLOBAL`)**
- Uses conditional requirement (`FIELD` requires `field`, etc.).
- Why: scope safety contract must be explicit.

3. **`additionalProperties` behavior**
- Allows extra fields to preserve extensibility.
- Tradeoff: easier expansion, but requires internal normalization.

### File: `/ai-platform/gateway/src/validators/eventSchema.js`

#### What it does
Validates event payload and optional canonical fields.

#### Why this matters
If event telemetry is unvalidated, training data quality degrades silently.

---

## D. Decision route and orchestration

### File: `/ai-platform/gateway/src/routes/decision.js`

#### High-level flow

1. Validate request body.
2. Sanitize protected context fields.
3. Load per-session intervention stats.
4. Call pipeline orchestrator.
5. Validate output scope again.
6. Persist decision log.
7. Return response.

#### Deep explanation of key blocks

1. **Protected context sanitization**
- Removes sensitive/protected fields if present.
- Why: avoid accidental model use of protected attributes.
- If removed: compliance risk.

2. **Intervention stats enrichment**
- Adds `interventions_shown` and `ms_since_last_intervention` from DB.
- Why: attention budget and cooldown guardrails require session memory.

3. **Pipeline call with rich params**
- Sends `tenantId`, `journey`, `phase`, `decision_type`, `scope`, `context`.
- Why: policy and fallback logic depend on phase/type/scope.

4. **Service boundary scope validation**
- Re-checks `result.scope` before response.
- Why: defense-in-depth, not trusting internal chain blindly.

5. **Decision persistence block**
- Stores request, ml result, rule result, experiment variant, response, metadata.
- Why: this record powers analytics, audits, and retraining.

### File: `/ai-platform/gateway/src/pipeline/pipelineOrchestrator.js`

This is the core of gateway decisioning.

#### Main blocks

1. **Normalization helpers (`normalizeAction`, confidence helpers)**
- Map many action aliases to canonical actions.
- Compute confidence band and suppression (`LOW|MEDIUM|HIGH`).
- Why: model outputs can vary; UI and analytics need canonical behavior.

2. **Pre-acquisition routing (`card_fit`, `abandonment`, `quality_guidance`, `auto`)**
- Tries ML policy first, then deterministic capability fallback.
- Why: avoid hard failures when model unavailable.

3. **Policy path metadata**
- Returns scoreboard (`alternativeScores`), exploration flag, expected reward.
- Why: explainability + experimentation diagnosis.

4. **Fallback path**
- Calls `evaluateAbandonment` / `evaluateQualityGuidance`.
- Why: availability and predictability under model failure.

5. **Classic path (`auto`/default)**
- Calls ai-service task model.
- Applies rules as guardrails.
- Resolves tooltip message.

6. **Result assembly**
- Adds `topFactors`, `featureVersion`, `rawFeatures`, `derivedFeatures`, `validation`, latency.
- Why: debug panel + operational observability.

#### Why confidence gating exists
Even a valid model score can be uncertain. Suppressing non-HIGH interventions reduces false positive nudges.

---

## E. Feature building in gateway

### File: `/ai-platform/gateway/src/pipeline/featureBuilder.js`

- Imports shared feature builder from monorepo path.
- Returns vector + names + map + raw/derived features + validation.
- Merges optional fraud signals.
- Why: one source of truth for features and debug metadata.

### File: `/ai-platform/gateway/src/pipeline/featureBuilderFallback.js`

- Local fallback copy when shared module path is unavailable in container layout.
- Risk: drift from canonical builder.
- Best practice: keep in lockstep and test parity.

---

## F. Rules and scope safety

### Files
- `/ai-platform/gateway/src/rules/conditionEvaluator.js`
- `/ai-platform/gateway/src/rules/ruleEngine.js`
- `/ai-platform/gateway/src/rules/scopeValidator.js`
- `/ai-platform/gateway/src/rules/defaultRules.js`
- `/ai-platform/gateway/src/rules/overrideEngine.js`

### Key ideas

1. **Condition evaluator**
- Maps external condition field names to context keys.
- Evaluates operators (`eq`, `gte`, etc.).

2. **Rule engine**
- Filters rules by tenant/journey/scope, then evaluates by priority.
- Returns first matching high-priority rule output.

3. **Scope validator**
- Guarantees output scope contract validity.

4. **Override engine**
- Hook point for custom tenant-specific override logic.

---

## G. Service layer files

### `/ai-platform/gateway/src/services/aiClient.js`
- HTTP client to ai-service `/predict`.
- Timeout + structured error response (does not crash process).
- Why: model service outages must degrade gracefully.

### `/ai-platform/gateway/src/services/configLoader.js`
- Loads JSON configs for rules/tooltips/experiments/capabilities.
- Why: market behavior should be config-driven, not code-forked.

### `/ai-platform/gateway/src/services/decisionService.js`
- Persists decisions.
- Updates outcomes for sessions.
- Computes observed reward metrics.
- Emits analytics logs.

#### Important assumption
`updateOutcome(sessionId, ...)` updates all decisions in session. This is simple but may over-attribute outcome to multiple actions.

### `/ai-platform/gateway/src/services/eventService.js`
- Canonical event normalization and label derivation.
- Stores raw payload + normalized interaction + derived labels.

### `/ai-platform/gateway/src/services/experimentService.js`
- Deterministic variant assignment by session hash.
- Why: stable user experience and valid experiment attribution.

### `/ai-platform/gateway/src/services/mlDecisionPolicy.js`
- Scores candidate actions with policy model.
- Applies guardrails and confidence thresholds.
- Supports epsilon-greedy exploration.

### `/ai-platform/gateway/src/services/preAcquisitionService.js`
- Deterministic fallback logic for card-fit, abandonment, quality guidance.
- Includes early-stage suppression to avoid nonsensical first-field interventions.

### `/ai-platform/gateway/src/services/tooltipService.js`
- Resolves localized tooltip content by key/market/severity/scope.

---

## H. Route files (non-decision)

### `/ai-platform/gateway/src/routes/events.js`
- Validates and persists events.
- If event is completion/drop_off, updates decision outcomes.

### `/ai-platform/gateway/src/routes/analytics.js`
- `/analytics/summary`: conversion and drop-off aggregates.
- `/analytics/uplift`: baseline vs AI-assisted conversion uplift.

### `/ai-platform/gateway/src/routes/health.js`
- Liveness endpoint for operations checks.

---

## I. Common mistakes in gateway edits

1. Modifying action strings without updating normalizers.
2. Adding new context features only in one place (not in shared builder).
3. Bypassing scope validation in "quick fixes".
4. Forgetting to persist new metadata needed by analytics/debug.
5. Changing guardrail defaults without per-market rollout plan.

---

## J. Mental model and analogy

Mental model: gateway is the **policy orchestrator**.

Analogy: an emergency dispatch center:

- incoming call = `/decision`
- risk scoring = ML models
- legal protocol = guardrails/rules
- dispatch decision = final action
- incident report = decision/event logs
- training academy = retraining scripts based on past outcomes

