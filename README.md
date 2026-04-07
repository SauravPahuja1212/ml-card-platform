# AI Decisioning Platform Monorepo

Production-oriented sidecar AI/ML decisioning platform for card application journeys.

## What this repository contains

- `ai-platform/`: backend sidecar platform (gateway, model service, feature builder, training)
- `ai-sdk/`: React SDK consumed by journey applications
- `demo-app/`: decoupled reference React journey app
- `e2e/`: Playwright regression tests
- `knowledge-base/`: architecture, ML, and operations documentation
- `docs/demo-guide.md`: live demo walkthrough for leaders and stakeholders

## Architecture summary

```text
React Journey App
  -> AI SDK (hooks + adapter)
  -> Gateway Decision API
  -> Feature Builder -> ML Models -> Rule Engine -> Experiment Layer
  -> Decision Response (scope-safe)
  -> Event/Decision Store + Training Pipeline
```

## Core capabilities

- Sidecar-first architecture (no AI logic embedded in journey business flow)
- Config-driven market enablement (default OFF)
- Hybrid decisioning (ML-first policy + guardrail rules + fallback)
- Scope-safe contracts (`FIELD|SECTION|PAGE|GLOBAL`)
- UX-safe progressive interventions (no abrupt field removal)
- Model lifecycle (versioning, shadow mode, Java retraining endpoints/CLI)

## Quick start

1. Start backend services:

```bash
cd ai-platform
docker compose up --build -d
curl http://localhost:3000/health
```

2. Start demo app:

```bash
cd demo-app
npm install
npm run dev
```

3. Open `http://localhost:5173`.

## One-command local ML refresh

From repo root:

```bash
make seed-local
make train-local
make reload-models
```

Single chained command:

```bash
make prep-demo
```

## Test commands

```bash
cd ai-platform/gateway && npm test -- --runInBand
cd ai-platform/ai-service-java && mvn test
cd ai-sdk && npm test -- --runInBand
cd demo-app && npm test
cd e2e && npx playwright test
```

## Enabling AI in another app

1. Install SDK: `npm install @ai-platform/sdk`
2. Wrap app root with `AIProvider`
3. Mount `useAIJourneyAdapter` once at journey shell level
4. Enable features by market config only

## Primary docs

- [Architecture](/Users/sauravpahuja/Documents/ML-Card-Proj/ARCHITECTURE.md)
- [Decision Policy](/Users/sauravpahuja/Documents/ML-Card-Proj/DECISION_POLICY.md)
- [Platform README](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/README.md)
- [SDK README](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/README.md)
- [Knowledge Base Index](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/docs/01_overview.md)
- [Journey and Market Enablement Playbook](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/docs/17_journey_market_enablement.md)
- [Deployment Guides](/Users/sauravpahuja/Documents/ML-Card-Proj/knowledge-base/deployment/deployment_overview.md)
- [Demo Guide](/Users/sauravpahuja/Documents/ML-Card-Proj/docs/demo-guide.md)
