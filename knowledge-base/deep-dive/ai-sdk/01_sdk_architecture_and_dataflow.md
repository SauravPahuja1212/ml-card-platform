# 01 SDK Architecture and Data Flow

## 1. Purpose of SDK in this platform

`ai-sdk` is the decoupling layer between React journeys and AI sidecar services.

It owns:

- API communication (`/decision`, `/events`)
- session context
- field-safe scope enforcement
- decision lifecycle behavior (debounce/cache/stale filtering)
- journey-level orchestration for pre-acquisition capabilities

It intentionally does not own business form UI logic.

## 2. Runtime map

```text
Journey UI
 -> AIProvider (session + client + refs)
 -> useAIField/useAIDecision hooks
 -> SidecarClient
 -> Gateway /decision + /events
```

Journey adapter path:

```text
Journey shell
 -> useAIJourneyAdapter
 -> request card-fit / in-form decisions
 -> emits adapter-owned state for safe rendering
```

## 3. Core module boundaries

- [src/index.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/index.ts): public exports/factory
- [src/types.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/types.ts): API contracts and error types
- [src/http.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/http.ts): HTTP response/error wrapper
- [src/client.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/client.ts): gateway calls and header/body shaping
- [src/hooks.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/hooks.ts): provider + field/session hooks
- [src/journeyAdapter.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/journeyAdapter.ts): pre-form/in-form orchestration

## 4. Decision request lifecycle

1. UI triggers `useAIField(...).requestDecision` or adapter periodic run.
2. hook computes metrics and scope context.
3. `useAIDecision.getDecision` applies cache check.
4. request sequence increments for stale filtering.
5. `SidecarClient.getDecision` sends request.
6. response passes scope + active-field safety checks.
7. safe decision is cached and exposed to UI.

## 5. Event lifecycle

1. field handlers emit canonical event via `trackEvent`.
2. SDK attaches field, timestamp, features, action interaction flags, outcome flags.
3. `SidecarClient.trackEvent` injects tenant/auth context.
4. gateway stores normalized event for training.

## 6. Safety contracts enforced by SDK

1. disabled mode = hard no-op (no network calls)
2. scope safety (`isScopeSafe`) before UI exposure
3. alias-based field equivalence for compatibility (`income` vs `annualIncome`)
4. stale response suppression via per-field sequence IDs
5. active-field guard for field-scoped decisions
6. cooldown + one-action policy in journey adapter in-form hints

## 7. Hidden assumptions

1. app wraps components with `AIProvider`.
2. journey fields use stable IDs compatible with alias map.
3. backend always returns `scope` with decision.
4. session IDs persist for the journey lifetime.

## 8. Mental model

SDK is an airlock:

- upstream sidecar may send rich/complex decisions
- downstream UI receives only safe, filtered, context-valid decisions

This keeps journeys stable while still allowing AI behavior evolution.
