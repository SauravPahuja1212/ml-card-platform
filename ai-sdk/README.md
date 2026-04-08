# AI SDK (`@ai-platform/sdk`)

React SDK for plug-and-play AI decisioning integration.

## Purpose

- keep journey UI free from AI business logic
- centralize session + telemetry + decision orchestration
- enforce scope-safe rendering and UX-safe lifecycle

## Architecture

```text
React App
  -> AIProvider
  -> Hooks (useAISession/useAIField/useAIDecision)
  -> useAIJourneyAdapter (journey-level orchestration)
  -> Sidecar API client
```

## Public API

- `AIProvider`
- `useAISession()`
- `useAIField(fieldId, options?)`
- `useAIDecision()`
- `useAIJourneyAdapter(params)`
- `createClient(config)`
- `isScopeSafe(scope, fieldId, section?)`

## Key behaviors

### Session and request management

- session ID lifecycle
- debounced decision requests
- per-field short TTL cache
- stale request filtering via sequence IDs
- stable-context request dedupe in journey adapter (prevents request storms/infinite loops)
- in-flight in-form request lock (prevents overlapping polling calls)
- activity gating before in-form polling (min session age, touched fields, activity score, idle refresh)

### Scope safety

- validates returned decision scope before exposing to UI
- supports field alias mapping for legacy/new field name compatibility
- drops cross-field and non-active-field decisions

### Lifecycle safety

- one in-form actionable hint at a time
- cooldown between in-form hints
- safe dismissal and expiry hooks
- no-op when SDK/config disabled

### Event telemetry normalization

`useAIField(...).handlers.trackEvent(...)` sends canonical interaction telemetry by default:

- `field`
- `timestamp`
- `features` (`time_spent`, `keystrokes`, `backspaces`, `focus_count`, `errors`)
- action interaction flags (`action_shown`, `action_dismissed`, `action_accepted`)
- outcome fields (`completed`, `time_to_complete`)

This keeps gateway event logs training-ready without journey-specific instrumentation code.

### Decision debug metadata

Decision metadata includes model-debug fields used by the demo and troubleshooting:

- `confidenceBand` (`LOW|MEDIUM|HIGH`)
- `rawFeatures`
- `derivedFeatures`
- `validation` warnings/errors
- `topFactors`

## Adapter model (market opt-in)

`useAIJourneyAdapter` controls pre-acquisition and in-form capabilities centrally:

- card-fit recommendation
- abandonment prevention
- quality guidance

Features are driven by config only:

- `features.card_fit.enabled`
- `features.abandonment.enabled`
- `features.quality_guidance.enabled`

Additional adapter thresholds (optional):

- `thresholds.interactionWindowMs`
- `thresholds.minSessionAgeMs`
- `thresholds.minFieldsTouched`
- `thresholds.minActivityScore`
- `thresholds.idleRefreshMs`

## Installation

```bash
npm install @ai-platform/sdk
```

Peer dependency: `react@^18.3.1`

## Minimal integration

```tsx
import { AIProvider, useAIField } from '@ai-platform/sdk'

function IncomeField() {
  const { decision, handlers } = useAIField('annualIncome')
  return (
    <>
      <input onFocus={handlers.onFocus} onBlur={handlers.onBlur} onChange={(e) => handlers.onChange(e.target.value)} />
      {decision?.action === 'SHOW_TOOLTIP' ? <p>{decision.message}</p> : null}
    </>
  )
}

export function AppRoot() {
  return (
    <AIProvider config={{
      baseUrl: 'http://localhost:3000',
      tenantId: 'tenant-us',
      apiKey: 'local-dev-secret-change-me',
      journey: 'credit-card-application',
    }}>
      <IncomeField />
    </AIProvider>
  )
}
```

## Build and test

```bash
cd ai-sdk
npm install
npm run build
npm test -- --runInBand
```

## Structure notes

Current canonical source is under `ai-sdk/src`. Standardized module folders are prepared for progressive extraction:

- `ai-sdk/hooks/`
- `ai-sdk/services/`
- `ai-sdk/context/`
- `ai-sdk/utils/`

## Related docs

- [Root Architecture](/Users/sauravpahuja/Documents/ML-Card-Proj/ARCHITECTURE.md)
- [Decision Policy](/Users/sauravpahuja/Documents/ML-Card-Proj/DECISION_POLICY.md)
- [Demo Guide](/Users/sauravpahuja/Documents/ML-Card-Proj/docs/demo-guide.md)
