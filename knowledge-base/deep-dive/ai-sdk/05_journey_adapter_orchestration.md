# 05 Journey Adapter Orchestration

Primary file: [src/journeyAdapter.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/journeyAdapter.ts)

## 1. High-level purpose

`useAIJourneyAdapter` provides journey-level orchestration so markets can enable AI capabilities with minimal UI rewiring.

Capabilities handled:

- card-fit recommendation (`pre_form`)
- abandonment prevention (`in_form`)
- quality guidance (`in_form`)

## 2. Why adapter exists

Without adapter, each journey team would manually implement:

- capability triggers
- in-form polling windows
- cooldown and one-hint policy
- pre-form/in-form context enrichment

Adapter centralizes this and keeps journey code mostly unchanged.

## 3. Main constructs

### Config models

- `JourneyAdapterConfig`
- `AdapterRequestConfig`
- feature toggles (`card_fit`, `abandonment`, `quality_guidance`)

### Runtime state

- `cardFitDecision`
- `inFormDecision`
- `cardRecommendations`

### Internal controls

- `cardFitRequestKeyRef` (prevent duplicate pre-form requests)
- `nextInFormHintEligibleAtRef` (cooldown gate)
- periodic evaluation interval (`interactionWindowMs`)

## 4. Decision orchestration flow

### Pre-form card-fit flow

1. evaluate if card-fit feature is enabled and trigger conditions match stage/location
2. build dedupe request key from session/market/context
3. request decision with `decision_type: card_fit`
4. accept only `SHOW_CARD_FIT`
5. extract and store top card recommendations

### In-form flow

1. run at interval during `in_form`
2. aggregate metrics from field metrics map
3. enrich with journey-level context (step, progress, fields touched, session age)
4. request decisions according to enabled features:
   - both enabled => `decision_type: auto` first (abandonment request config)
   - only abandonment => `decision_type: abandonment`
   - only quality => `decision_type: quality_guidance`
5. allow only actionable in-form actions:
   - `SHOW_SAVE_RESUME`, `SHOW_QUALITY_HINT`, `SHOW_NUDGE`, `NO_ACTION`
6. apply cooldown when actionable decision is shown

## 5. Safety behavior

1. adapter does nothing if session or adapter config is disabled
2. in-form hints are cooldown-controlled
3. duplicate/no-change decisions are ignored (`sameDecision` check)
4. action allowlist prevents unsupported actions surfacing in in-form UI

## 6. Common pitfalls

1. setting too short `interactionWindowMs` can create noisy request patterns
2. forgetting cooldown leads to stacked hints perception
3. using unstable `runtime.extraContext` objects can invalidate memoization/deduping
4. misconfigured request scopes can cause backend suppression due to scope mismatch

## 7. Extension guidance

To add a new capability:

1. add feature toggle and request config type
2. define default request shape and trigger rules
3. add action allowlist/update rendering semantics
4. add tests for enabled/disabled/cooldown paths
5. document in SDK README and deep-dive docs
