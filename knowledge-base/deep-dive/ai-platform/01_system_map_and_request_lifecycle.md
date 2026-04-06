# 01 System Map and Request Lifecycle

## 1. High-level overview

The `ai-platform` folder is a sidecar AI backend. It does not own UI rendering and does not own business form code. It owns:

- decisioning logic
- model inference
- event and outcome logging
- retraining and model lifecycle

In short: it is the "brain + memory" layer that journey apps call through SDK.

## 2. Where this code executes

- `gateway/`: long-running Node service (Fastify), receives `/decision` and `/events`.
- `ai-service/`: long-running Python service (FastAPI), loads models and predicts.
- `feature-builder/`: shared logic imported by both runtime and training code.
- `training/`: batch scripts run manually, scheduled, or CI-triggered.

## 3. End-to-end request flow (decision)

```text
SDK -> POST /decision (gateway)
  -> validate body + auth + requestId
  -> build deterministic features
  -> evaluate ML policy (or task model)
  -> apply guardrails (scope/phase/cooldown/budget/confidence band)
  -> optional rule guardrails
  -> persist decision
  -> return action + metadata
```

### Why this order?

1. Validate early to avoid garbage-in cost.
2. Feature build before model calls to keep consistency.
3. Guardrails after scoring to prevent harmful outputs.
4. Persist decision for observability and training feedback loops.

## 4. End-to-end event flow (telemetry)

```text
SDK -> POST /events (gateway)
  -> validate body
  -> normalize to canonical interaction schema
  -> derive labels (completion/drop_off/assist_success/etc.)
  -> persist event
  -> if completion/drop_off: update corresponding decisions with outcomes
```

### Why canonical interaction schema matters

If raw UI payload is stored directly, every frontend variant pollutes data shape.
Canonical normalization gives one stable training schema.

## 5. End-to-end training flow

```text
Mongo events/decisions
  -> training pipeline reads rows
  -> shared feature builder
  -> outcome-based labels
  -> train model
  -> save versioned artifact (.pkl)
  -> quality gates
  -> promote candidate
  -> reload ai-service model registry
```

## 6. Core contracts you must never break

1. Scope contract in decisions: `FIELD|SECTION|PAGE|GLOBAL`.
2. Feature version + ordered feature names.
3. Outcome label semantics:
   - `drop_off=1` means true observed drop-off.
   - `completion=1` means true observed completion.
4. Decision action safety:
   - no unsupported action should crash UI.
5. Market isolation:
   - config overrides per tenant/market should not leak globally.

## 7. Hidden assumptions in architecture

1. `sessionId` is stable for a user journey session.
2. Event ordering is "good enough" for session aggregation.
3. Model artifacts in `models/` are readable by ai-service runtime.
4. Feature builder Node and Python implementations are equivalent.

If these assumptions fail, model quality and explainability degrade quickly.

## 8. Mental model

Think of this platform as three loops:

1. Online decision loop (milliseconds): request -> decision.
2. Telemetry loop (seconds): interaction/outcome -> storage.
3. Learning loop (hours/days): data -> retrain -> rollout.

## 9. Beginner analogy

Imagine a driving instructor system:

- Gateway = instructor receiving live driver behavior.
- AI service = reasoning engine predicting best advice.
- Guardrails = road safety laws that override risky advice.
- Event logs = trip recordings.
- Training scripts = periodic review sessions improving future coaching.

## 10. Before editing checklist

1. Which loop am I touching (online/telemetry/learning)?
2. Which contract can break if I change this?
3. Do I need a feature version bump?
4. Which unit and e2e tests validate this path?

