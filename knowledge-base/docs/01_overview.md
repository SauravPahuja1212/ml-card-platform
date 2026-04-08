# 01 Overview

## Purpose and audience

This document is the first stop for:

- new engineers onboarding to the platform
- product and delivery teams who need a high-level operating model
- leadership reviewers validating architecture and rollout safety

## Beginner explanation

This project is an AI sidecar for card journeys. Instead of embedding AI logic in every app screen, the app sends context through an SDK and receives a safe decision response. That response can be a tooltip, a nudge, a card-fit recommendation, or no action.

In short:

- application code remains business-focused
- AI logic is centralized
- markets enable features by config, not code rewrites

## What is in this repository

- `ai-platform/`: backend services and model lifecycle
- `ai-sdk/`: React integration package
- `demo-app/`: reference journey experience
- `e2e/`: end-to-end platform behavior tests
- `knowledge-base/`: architecture, ML, deployment, and operations docs

## End-to-end flow

```text
User Interaction in React App
  -> SDK collects session and behavior context
  -> Gateway validates request + scope
  -> Feature builder derives deterministic features
  -> ML policy scores actions
  -> Rules/guardrails enforce safety
  -> Experiment layer tags variant
  -> Final scoped decision returned to SDK
  -> SDK lifecycle filters and renders progressive assistance
```

## Core design principles

- decoupled by default: UI does not implement AI decision logic
- progressive UX only: no abrupt field removal
- strict scope safety: `FIELD|SECTION|PAGE|GLOBAL`
- one intervention policy: avoid stacking hints
- measured rollout: experiments + market feature flags + kill switch

## Real example from this repo

1. `demo-app` triggers a decision request through `useAIField` or `useAIJourneyAdapter`.
2. `gateway/src/pipeline/pipelineOrchestrator.js` routes to ML policy and fallback logic.
3. `gateway/src/services/mlDecisionPolicy.js` ranks candidate actions using expected reward.
4. `ai-service-java` serves model predictions and feature-factor metadata.
5. SDK filters stale/cross-field responses before rendering.

## What success looks like

- existing journey behavior is identical when features are OFF
- interventions appear only when context warrants them
- model/rule decisions are explainable and traceable
- new markets onboard by config with no architecture fork

## Why this matters

This approach minimizes product risk while enabling continuous AI improvement. Teams can ship better assistance without rewriting journey apps every quarter.
