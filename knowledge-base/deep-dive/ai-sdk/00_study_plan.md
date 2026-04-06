# 00 Study Plan: Onboard the SDK Safely

## Goal

By the end of this track, you should be able to:

1. integrate SDK in an existing journey with minimal code changes
2. explain why and when SDK sends decision/event calls
3. debug stale responses, scope mismatch drops, and cooldown behavior
4. safely extend SDK types/actions without breaking legacy journeys

## Recommended sequence

1. Batch 01: architecture and request lifecycle
2. Batch 02: types/contracts and error semantics
3. Batch 03: client/http and transport behavior
4. Batch 04: hooks/provider, cache/debounce/stale filtering, field lifecycle
5. Batch 05: journey-level adapter orchestration (pre-form + in-form)
6. Batch 06: tests/build/package + extension playbook
7. Line-by-line docs for core files before making code changes

## Practical workflow

1. Open one batch doc and matching source file side-by-side.
2. Trace one scenario end-to-end in demo app.
3. Change one small behavior.
4. Run SDK tests.
5. Verify no infinite requests and scope-safe rendering in demo.

## Daily command set

```bash
cd /Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk
npm test -- --runInBand
npm run build
```

## Golden rules before editing

1. never bypass `isScopeSafe` and field alias checks
2. never remove stale-response sequence filtering
3. keep cooldown and one-hint behavior for in-form interventions
4. keep SDK disabled mode as hard no-op
5. maintain backward compatibility in action/type unions

## Common confusion points

- Why decisions are sometimes dropped even when backend returns data:
  scope/active-field/stale checks intentionally suppress unsafe or stale decisions.

- Why both `useAIField` and `useAIJourneyAdapter` exist:
  `useAIField` is field-level integration; adapter orchestrates cross-journey capabilities.

- Why SDK caches decisions briefly:
  to avoid noisy repeated network calls while preserving responsiveness.
