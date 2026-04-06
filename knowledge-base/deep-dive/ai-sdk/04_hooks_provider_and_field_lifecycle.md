# 04 Hooks, Provider, Scope Safety, and Hint Lifecycle

Primary file: [src/hooks.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/hooks.ts)

## 1. High-level purpose

`hooks.ts` implements the React integration layer:

- `AIProvider`
- `useAISession`
- `useAIDecision`
- `useAIField`
- `isScopeSafe`

This file is where most SDK runtime safety is enforced.

## 2. Safety primitives in this file

### 2.1 Scope and alias safety

- `isScopeSafe(...)`
- `resolveEquivalentFields(...)`
- `fieldsEquivalent(...)`

Behavior:

1. `GLOBAL` and `PAGE` scopes are accepted broadly
2. `SECTION` requires section match when specified
3. `FIELD` requires alias-aware field equivalence and optional section match

Why alias support matters:
- backend rule/model may use `income`, UI field may be `annualIncome`.

### 2.2 Session and shared refs in provider

`AIProvider` stores:

- `clientRef`
- `activeFieldRef`
- `cacheRef`
- `requestSeqRef`

Why refs instead of state:
- these are mutable, request-lifecycle values not intended to trigger re-renders.

### 2.3 `useAIDecision.getDecision`

Core pipeline:

1. skip when disabled/no client
2. read short TTL cache unless force
3. increment per-field sequence
4. build scope defaults
5. call `client.getDecision`
6. drop stale response if sequence mismatch
7. enforce field + active-field + `isScopeSafe`
8. cache safe decision

This is the anti-stale and anti-cross-field gate.

## 3. `useAIField` lifecycle behavior

### Metrics collection

- tracks `time_spent`, `keystrokes`, `backspaces`, `focus_count`, `errors`

### Handler behavior

- `onFocus`: marks active field, increments focus, schedules inactivity timer
- `onChange`: increments keystrokes, clears current hint, resets inactivity timer
- `onKeyDown`: increments backspaces
- `onBlur`: finalizes dwell time, clears active field, sends immediate decision request

### Decision timing controls

- debounced requests (`debounceMs`)
- inactivity-triggered request (`inactivityMs`)
- immediate requests for blur/manual trigger

### Event telemetry behavior

`trackEvent` sends canonical payload with:

- field + timestamp
- feature snapshot
- action interaction flags
- optional completion/time-to-complete

Network failures are swallowed to avoid blocking user typing flow.

## 4. Why this implementation is robust

1. stale response filtering avoids older network responses overwriting newer context
2. active-field guard prevents hints appearing for previously focused fields
3. clear-on-change reduces stale hint persistence
4. disabled mode returns clean no-op behavior

## 5. Common regression risks

1. removing `requestSeqRef` checks causes race-condition UI bugs
2. bypassing `isScopeSafe` enables cross-field leakage
3. reducing clear-on-change behavior can cause sticky hints
4. creating new client every render can cause perf/network churn

## 6. Practical debug checklist

If decisions are not showing:

1. verify `AIProvider` wraps component tree
2. check `enabled` is true
3. inspect `decision.scope` and field alias map
4. inspect `activeFieldRef` behavior on focus/blur
5. check cache TTL and request sequence in logs/dev tools
