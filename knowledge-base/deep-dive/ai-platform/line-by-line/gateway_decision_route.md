# Line-by-Line Deep Dive: `gateway/src/routes/decision.js`

File: [decision.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/routes/decision.js)

## 1. High-level overview

This route is the API boundary for decisioning requests (`POST /decision`).
It is responsible for validation, context sanitization, orchestration call, scope-safe response enforcement, and non-blocking persistence.

It is one of the most critical safety files in gateway because it sits between external input and internal policy logic.

## 2. File flow

1. validate request schema
2. remove protected attributes from context
3. enrich context with intervention stats
4. execute pipeline orchestrator
5. enforce scope contract on output
6. persist decision log (best-effort)
7. return canonical response

## 3. Block-by-block explanation

### Lines 6-13: imports

- validator, clients, pipeline orchestrator, and scope validator are loaded.

Why this composition:
- route should orchestrate services, not reimplement business logic.

### Lines 14-23: `PROTECTED_CONTEXT_FIELDS`

Lists sensitive attributes removed from model context.

Why this exists:
- prevents accidental use of protected class data in decisioning.

If removed:
- compliance risk and fairness policy violations.

### Lines 25-33: `sanitizeContext`

Makes a shallow copy and deletes protected keys.

Why copy instead of mutate original:
- avoids side effects in shared references and improves debugging.

### Lines 35-45: request entry + schema validation

- captures request timing and `requestId`.
- validates body via Ajv.

Why fail fast:
- reject malformed payloads before any DB/AI I/O.

### Lines 47-60: context extraction + intervention stats enrichment

- reads payload fields.
- sanitizes context.
- if `sessionId` exists, fetches:
  - `interventions_shown`
  - `ms_since_last_intervention`

Why this enrichment matters:
- policy guardrails depend on session-level memory (budget/cooldown).

### Lines 62-78: pipeline execution and AI unavailability handling

- calls `runPipeline(...)` with full context.
- handles `AI_UNAVAILABLE` with explicit HTTP `503`.

Why explicit 503 branch:
- gives frontend deterministic service-failure signal.

### Lines 80-93: service-boundary scope enforcement

- validates returned `result.scope`.
- returns HTTP `500` if invalid.

Why this second check is mandatory:
- defense in depth, even if internal logic should already be safe.

### Lines 95-107: success log payload

Logs key observability fields:

- action lineage (`mlAction`, `ruleId`, `finalAction`)
- confidence
- phase/decision type
- latency

Why this is important:
- post-demo debugging and production incident triage.

### Lines 108-130: non-fatal decision persistence

- inserts decision document with request/ml/rule/experiment/response blocks.
- DB failure does not fail API response.

Design rationale:
- decision API should remain available even if analytics persistence is temporarily failing.

### Lines 132-145: response contract

Returns canonical response fields used by SDK:

- `action`, `message`, `confidence`, `scope`, `metadata`
- `drop_off_risk`, `drop_off_confidence`

Why strict response shape matters:
- SDK lifecycle logic depends on stable keys for hint rendering and stale-response filtering.

## 4. Concepts explained

- `API boundary hardening`: validate and sanitize at ingress, validate again at egress.
- `best-effort persistence`: analytics write should not block core user interaction.
- `scope-safe contract`: no action can be returned without valid scope.

## 5. Data flow walkthrough

Input:

- raw `POST /decision` payload

Transform:

- validate -> sanitize -> enrich -> pipeline -> validate output -> persist

Output:

- canonical decision response consumed by AI SDK hooks (`useAIField`, `useAIDecision`).

## 6. Hidden assumptions

1. client always sends required context metrics.
2. session IDs are stable enough for intervention tracking.
3. downstream pipeline returns fast enough to maintain UX responsiveness.

## 7. Improvements

1. add explicit metric for sanitization drops count.
2. add request schema version in response metadata.
3. add circuit-breaker policy around repeated AI 503 errors.

## 8. Beginner mistakes to avoid

1. bypassing `sanitizeContext` for quick experiments.
2. treating DB persistence failures as harmless without monitoring.
3. returning route responses without validating scope.

## 9. Mental model

This route is an airport security checkpoint:

- screens inbound payload
- removes prohibited items
- lets decision engine operate
- re-checks outbound package before handing to passenger

## 10. Simple analogy

A bank teller who:

- verifies form completeness,
- redacts prohibited details,
- asks internal advisor for recommendation,
- confirms recommendation applies to the correct account section,
- records transaction safely.
