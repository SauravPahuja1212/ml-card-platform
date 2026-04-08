# 02 Architecture

## Purpose and audience

Use this document when you need to understand component boundaries, data flow, and extension points.

## Beginner explanation

Think of the platform as two parts:

- journey app + SDK (client side)
- sidecar decisioning platform (server side)

The app never decides AI behavior directly. It asks the sidecar and renders only safe responses.

## Runtime components

### Client boundary

- `demo-app` (or any React app): UI only
- `ai-sdk`: hooks, adapter, decision lifecycle, client safety checks

### Platform boundary

- `gateway` (Fastify): API ingress, request validation, pipeline orchestration
- `feature-builder`: deterministic transformation of raw context to model vector
- `ai-service-java` (Spring Boot): model inference, explainability, model routing
- `rule engine`: config-driven guardrails and fallback constraints
- `experiment service`: deterministic variant assignment
- `mongodb`: event + decision + outcome storage

## Architecture diagram

```text
React App
  -> AI SDK
  -> Gateway API
      -> Decision Pipeline
          -> Feature Builder
          -> ML Models
          -> Rule Guardrails
          -> Experiment Assignment
      -> Decision Store
  -> Response to UI (scope-safe)
```

## Data contracts and boundaries

- Request contract: session, tenant, journey, decision type, phase, scope, context
- Response contract: action, confidence, scope, metadata, model/rule trace
- Scope is mandatory and validated at multiple layers

## Extension points

- add new action types at policy layer plus adapter-safe handling
- add new model families in `ai-service-java` model loader
- add new experiments via config JSON
- add capability-specific policies without touching UI component logic

## Reliability patterns

- fallback to deterministic capability logic when model unavailable
- no-op safe return when no valid action exists
- cache and stale response filtering in SDK
- health endpoints for all runtime services

## Common anti-patterns to avoid

- embedding model thresholds in UI components
- bypassing SDK and calling gateway directly from random components
- using non-versioned feature logic in training scripts
- skipping scope validation in render layer

## Why this matters

A clean architecture is what makes the platform reusable, auditable, and safe across multiple markets and journey variations.
