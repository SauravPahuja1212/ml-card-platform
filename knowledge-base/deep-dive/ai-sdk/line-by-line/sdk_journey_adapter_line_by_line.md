# Line-by-Line Deep Dive: `src/journeyAdapter.ts`

File: [journeyAdapter.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/journeyAdapter.ts)

## 1. High-level purpose

This file provides the journey-level orchestration abstraction.
It allows feature-toggle-based AI enablement with minimal journey code changes.

## 2. Key blocks

### Lines 11-65: adapter types

Defines feature toggle config, request config, runtime context, and adapter state.

Why this matters:
- all market-level behavior is configured via these interfaces, not hardcoded journey logic.

### Lines 66-80: constants and feature-enabled helper

- zero metrics baseline for pre-form card-fit calls
- in-form action allowlist

### Lines 82-97: `aggregateMetrics`

Aggregates field-level metrics map into journey-level metrics.

Why:
- in-form capability decisions need session/journey-level behavior windows, not one field snapshot.

### Lines 99-114: `extractCardRecommendations`

Normalizes response metadata cards into typed array.

### Lines 116-154: default request configs and merge helper

Default configs for:

- `card_fit`
- `abandonment`
- `quality_guidance`

`mergeRequestConfig` allows partial market overrides while preserving safe defaults.

### Lines 156-176: trigger/same-decision helpers

- `shouldTrigger` enforces stage/location gates.
- `sameDecision` prevents state churn for unchanged decisions.

### Lines 178-225: hook setup

Reads adapter/session config and initializes refs/state.

Critical refs:

- card-fit request dedupe key
- next in-form eligible time
- session start time

### Lines 235-278: `requestCardFit`

Card-fit flow:

1. skip when disabled/not in trigger conditions
2. dedupe by request key
3. request decision with `decision_type: card_fit`
4. accept only `SHOW_CARD_FIT`
5. extract cards and update state

### Lines 279-282: in-form dismiss

- clears in-form decision
- pushes next eligibility by cooldown

### Lines 284-389: in-form orchestration effect

Loop behavior:

1. run only when adapter is enabled and stage is in-form
2. interval-based evaluation (`interactionWindowMs`)
3. compute aggregated metrics + progress/session context
4. decision routing logic:
   - both features on -> `auto`
   - only abandonment -> `abandonment`
   - only quality -> `quality_guidance`
5. accept only safe allowlist actions
6. apply cooldown for actionable hints

### Lines 391-414: returned adapter API

Returns stable memoized object with:

- enabled flags
- stage/location
- state
- `requestCardFit`
- `dismissInFormDecision`

## 3. Hidden assumptions

1. caller supplies stable `runtime` and `fieldMetrics` references as much as possible.
2. backend `auto` arbitration behaves as expected when both features enabled.
3. periodic interval is acceptable for product UX/performance targets.

## 4. High-risk edits

1. removing cooldown ref updates
2. allowing all actions in in-form path
3. dropping request dedupe for card-fit
4. using very aggressive interval values without rate controls

## 5. Mental model

Adapter is a journey-level conductor:

- pre-form: asks for recommendation once at right trigger
- in-form: periodically checks for safe interventions
- keeps interventions controlled and non-disruptive
