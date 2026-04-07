# Architecture

## Beginner view

Think of this platform as an external brain for journey apps. The app asks for guidance, the sidecar decides, and the app only renders safe outputs.

## Technical deep dive

### Runtime components

- `demo-app`: UI layer only
- `ai-sdk`: session, event tracking, hint lifecycle, stale filtering, scope checks
- `gateway` (Fastify): decision orchestration, rules, experiments, persistence
- `feature-builder`: deterministic features used by both inference and training
- `ai-service-java` (Spring Boot): model serving, explainability payloads, model retrain/reload
- `mongodb`: events + decisions for analytics and retraining
- `models`: versioned Java model artifacts (`*.json`)

### Data flow

```text
User interaction
  -> SDK tracks event
  -> Gateway /events persists telemetry

Decision request
  -> SDK /decision
  -> Gateway builds features
  -> ML policy scoring and/or task model scoring
  -> Guardrail rules + scope validation + experimentation
  -> Final action with metadata
  -> SDK validates scope + lifecycle, then renders in UI
```

### Decision pipeline

```text
Input Context
  -> Feature Builder
  -> ML Model(s)
  -> Rule Engine (guardrails/fallback)
  -> Experiment Layer
  -> Ranked Safe Action
```

## Example from this repo

- Feature builder: `ai-platform/feature-builder/index.js`
- ML policy selector: `ai-platform/gateway/src/services/mlDecisionPolicy.js`
- Pipeline orchestration: `ai-platform/gateway/src/pipeline/pipelineOrchestrator.js`
- SDK adapter: `ai-sdk/src/journeyAdapter.ts`

## Why this matters

- Prevents AI coupling to product code
- Enables market rollout via config only
- Allows independent evolution of models, rules, and UX policy
