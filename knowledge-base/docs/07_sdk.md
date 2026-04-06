# 07 SDK

## Purpose and audience

This document is for frontend engineers integrating AI features into React journeys with minimal code change.

## Beginner explanation

The SDK is your single integration surface. It handles session context, event tracking, decision requests, stale response filtering, and scope-safe rendering.

You should not call gateway routes directly from UI components.

## Public integration primitives

- `AIProvider`: config + session boundary
- `useAISession()`: current session info
- `useAIField(fieldName)`: field-level tracking + scoped decision access
- `useAIDecision()`: low-level decision calls
- `useAIJourneyAdapter(...)`: journey-level orchestration for pre-acquisition capabilities

## Runtime protections in SDK

- debounce to avoid request bursts
- per-field cache with TTL
- stale sequence filtering to ignore late responses
- active field checks to block cross-field leakage
- scope alias support for legacy/new field naming differences

## Adapter model (recommended)

`useAIJourneyAdapter` centralizes:

- card-fit recommendation trigger
- abandonment and quality-guidance polling windows
- one-hint policy and cooldown handling
- safe handling for unknown actions

This keeps journey components simple and backward-compatible.

## Example integration pattern

1. wrap app root with `AIProvider`
2. use field hooks in input components
3. mount adapter once in journey shell
4. render decision output only after scope match check

## Common integration mistakes

- calling SDK hooks outside provider
- rendering field hint without scope validation
- triggering manual decision calls on every keystroke
- keeping AI enabled in all markets without config controls

## Troubleshooting

- if decision always null: verify provider config and API key
- if hints appear for wrong field: verify alias map and scope data
- if call volume spikes: review debounce + inactivity settings

## Why this matters

The SDK is the abstraction that keeps AI decoupled from product code while still delivering rich behavior.
