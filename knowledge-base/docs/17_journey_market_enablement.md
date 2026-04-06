# 17 Journey and Market Enablement Playbook

## Purpose

This is the practical guide for enabling the AI sidecar on any existing card application journey with minimal code changes.

## Target outcome

- existing journey remains behaviorally unchanged by default
- AI is enabled by config-only market opt-in
- no per-field AI rewiring required
- rollout is reversible via kill switches

## Adoption model

### What changes once per journey app

1. install and wire SDK provider once at app shell/root.
2. mount journey adapter once at journey shell/root.
3. load market config JSON.

### What does NOT change

- existing form business logic
- field-level validation logic
- page navigation logic
- underwriting/business APIs

## Prerequisites checklist

- journey app is React-based (or has React host shell)
- gateway URL and API key available per environment
- tenant and journey identifiers finalized
- market config source decided (file/config service)

## Minimal integration steps

### Step 1: install SDK

```bash
npm install @ai-platform/sdk
```

### Step 2: add provider at app root

```tsx
import { AIProvider } from '@ai-platform/sdk'

<AIProvider config={{
  baseUrl: process.env.VITE_GATEWAY_URL!,
  tenantId: 'tenant-us',
  apiKey: process.env.VITE_GATEWAY_API_KEY,
  journey: 'credit-card-application',
  enabled: true,
}}>
  <App />
</AIProvider>
```

### Step 3: mount adapter once in journey shell

```tsx
import { useAIJourneyAdapter } from '@ai-platform/sdk'

const adapter = useAIJourneyAdapter({
  screen,
  currentStep,
  marketId,
  fieldMetrics,
  config: marketAiConfig,
  runtime: { stage, locationKey },
})
```

### Step 4: render adapter-owned surfaces only

- pre-form card-fit panel surface
- in-form hint/nudge surface

Keep rendering defensive: ignore unsupported actions safely.

## Market config model (self-serve)

```json
{
  "enabled": true,
  "features": {
    "card_fit": { "enabled": false },
    "abandonment": { "enabled": false },
    "quality_guidance": { "enabled": false }
  },
  "thresholds": { "interactionWindowMs": 8000 },
  "cooldowns": { "hintMs": 8000 }
}
```

Recommended rollout order:

1. `card_fit`
2. `abandonment`
3. `quality_guidance`

## Rollout strategy by market

1. baseline OFF validation (no regressions).
2. pilot one market and one journey.
3. enable low experiment traffic.
4. monitor intervention quality and funnel metrics.
5. ramp gradually.
6. promote defaults when stable.

## Kill switch strategy

Each capability has independent OFF toggle:

- `features.card_fit.enabled=false`
- `features.abandonment.enabled=false`
- `features.quality_guidance.enabled=false`

No deployment required for feature shutdown when config source is dynamic/reloaded.

## Backward compatibility guarantees

- unknown actions are ignored safely by adapter/UI layer
- features default OFF
- scope checks prevent cross-field leakage
- no-op path when AI disabled or unavailable

## Validation checklist before go-live

- all features OFF: UX matches baseline journey
- scope-safe rendering verified on field/section/page/global actions
- one-hint and cooldown behavior confirmed
- experiment metadata visible in decision logs
- kill switches tested in lower environment

## Operational handoff checklist

- dashboard with latency/error/action distribution available
- alerting thresholds defined
- owner for config change approvals defined
- model rollback and feature rollback procedures documented

## Common onboarding mistakes

- mounting adapter in multiple nested components
- enabling all capabilities at once in first rollout
- skipping baseline OFF regression run
- treating policy model scores as user-facing explanations

## Why this matters

This playbook ensures any market or journey can adopt AI in a controlled, low-risk, and reusable way without breaking existing customer flows.
