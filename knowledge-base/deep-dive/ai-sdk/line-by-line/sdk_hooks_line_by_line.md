# Line-by-Line Deep Dive: `src/hooks.ts`

File: [hooks.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/hooks.ts)

## 1. High-level purpose

This file is the SDK runtime engine for React integration.
It combines provider context, decision requests, field metrics tracking, and scope-safe decision filtering.

## 2. Block-by-block walkthrough

### Lines 21-44: default field/alias maps

- field->section map supports default scope construction.
- alias map supports backward-compatible field equivalence.

Why important:
- prevents backend/frontend field naming mismatches from breaking hints.

### Lines 55-102: scope safety helpers

Functions:

- `isScopeSafe`
- `resolveEquivalentFields`
- `fieldsEquivalent`

Key behavior:
- accepts PAGE/GLOBAL broad scopes
- enforces section/field correctness for scoped decisions

### Lines 104-109: `createSessionId`

Uses `crypto.randomUUID` when available, otherwise fallback random string.

### Lines 111-149: provider context contracts/defaults

Defines provider config and shared mutable refs:

- active field
- cache
- request sequence map

### Lines 150-212: `AIProvider`

Core behaviors:

1. creates/reuses `SidecarClient` when config changes
2. supports explicit disable mode (`client = null`)
3. publishes context value to hooks

Risk area:
- if client recreation logic is removed, stale tenant/baseUrl can leak across sessions.

### Lines 214-222: `useAISession`

Returns session identity and enabled flag to consumers.

### Lines 224-236: cache helper

- returns cached decision until TTL expiry
- removes expired entries lazily

### Lines 238-335: `useAIDecision`

`getDecision` pipeline:

1. disabled/no-client short-circuit
2. cache lookup
3. increment per-field request sequence
4. request decision from backend
5. stale-response suppression (sequence mismatch)
6. alias-aware FIELD scope matching
7. active-field guard
8. final `isScopeSafe` gate
9. cache accepted decision

This block is the anti-race safety core.

### Lines 337-350: field hook types

Defines `AIFieldState` and handler surface for UI consumption.

### Lines 352-536: `useAIField`

Subsystems:

1. local metrics refs
2. timers for debounce/inactivity
3. decision lifecycle (`fireDecision`, `requestDecision`, `clearDecision`)
4. event telemetry normalization (`trackEvent`)
5. UI interaction handlers (`onFocus`, `onBlur`, `onChange`, `onKeyDown`)

Key design choices:

- clear current decision on change to prevent stale hints
- immediate decision on blur and inactivity timeout
- swallow telemetry network errors to avoid UX disruption

## 3. Hidden assumptions

1. components call handlers in realistic order (`onFocus` -> `onChange` -> `onBlur`).
2. app does not mutate alias maps on every render.
3. backend decisions include stable scope semantics.

## 4. High-risk edits

1. removing sequence checks
2. bypassing active field checks
3. changing default debounce/inactivity values without validating request rates
4. altering telemetry payload keys without backend schema coordination

## 5. Mental model

`hooks.ts` is a traffic controller:

- tracks user motion on each field,
- schedules when to ask backend,
- rejects unsafe/late responses,
- exposes only valid signals to UI.
