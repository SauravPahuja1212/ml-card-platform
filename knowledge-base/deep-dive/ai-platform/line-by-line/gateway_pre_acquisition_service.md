# Line-by-Line Deep Dive: `gateway/src/services/preAcquisitionService.js`

File: [preAcquisitionService.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/services/preAcquisitionService.js)

## 1. High-level overview

This file provides deterministic fallback and enrichment logic for the three pre-acquisition capabilities:

- card-fit recommendation
- abandonment prevention
- quality guidance

It is intentionally rules/heuristics-based and config-driven so journeys still work when policy model is unavailable.

## 2. File flow

Public exports:

1. `buildCardFitRecommendations(...)`
2. `evaluateAbandonment(context, capabilitiesConfig)`
3. `evaluateQualityGuidance(context, capabilitiesConfig)`

These are called from `pipelineOrchestrator.js` in explicit `decision_type` branches and `auto` arbitration fallback.

## 3. Block-by-block explanation

### Lines 6-80: `DEFAULT_CAPABILITIES`

Defines default tuning knobs for:

- global priority order
- attention budget
- per-capability weights, thresholds, policy maturity gates, and messages

Why it exists:
- safe defaults guarantee behavior if tenant config is missing/partial.

### Lines 82-90: `hashString`

Used for deterministic intent bucketing.

Why deterministic assignment:
- same session gets stable recommendations without random oscillation.

### Lines 92-98: `normalizeMarket`

Normalizes market identifiers to `US`, `UK`, `IN`.

Why:
- card catalog lookup should not depend on inconsistent market naming from clients.

### Lines 100-154: `cardCatalogForMarket`

Resolution order:

1. config override (`capabilitiesConfig.card_fit.markets`)
2. built-in market catalog fallback

If this function is removed:
- `SHOW_CARD_FIT` cannot produce top-2 products and the demo loses business relevance.

### Lines 156-172: `inferIntentBucket`

Intent source priority:

1. explicit context fields (`preferred_rewards`, `intent`, etc.)
2. deterministic segment fallback by session hash

Why this matters:
- new users may not provide enough explicit signals; segment fallback avoids empty recommendations.

### Lines 174-205: reasons and messaging helpers

- `buildReasons` loads human-readable reasons per bucket.
- `collectCardFitEvidenceSignals` marks which context signals were actually present.
- `cardFitMessageForLevel` chooses message by personalization depth.

Why evidence signals are tracked:
- supports explainability in demo panel and avoids over-claiming personalization.

### Lines 207-232: numeric and stage/policy helpers

- `toNumber` prevents malformed numeric inputs.
- `deriveJourneyStage` converts progress into `early/mid/late`.
- `meetsPolicy` enforces maturity constraints.

Why stage abstraction is useful:
- quality and abandonment interventions should vary by journey position.

### Lines 234-264: `buildCardFitRecommendations`

Core logic:

1. infer intent bucket
2. resolve market card catalog
3. compute personalization level (`personalized | segment | generic`)
4. derive confidence and rank-adjusted scores
5. return top card objects + reasons + metadata

Important nuance:
- `source` returns `rules_fallback` when ML context is unavailable.

### Lines 266-362: `evaluateAbandonment`

Risk score formula (normalized weighted blend):

- time spent
- backspaces
- errors
- focus vs keystrokes imbalance

Then applies safety in order:

1. attention budget
2. cooldown
3. early-stage suppression
4. threshold + policy gate for `SHOW_SAVE_RESUME`
5. threshold + policy gate for `SHOW_NUDGE`
6. default `NO_ACTION`

Why this order:
- hard UX safety should run before business logic triggers.

### Lines 364-431: `evaluateQualityGuidance`

Quality risk formula:

- error count + backspace ratio weighted blend

Then applies:

1. attention/cooldown
2. stage-adjusted threshold
3. eligibility policy gate
4. returns `SHOW_QUALITY_HINT` or `NO_ACTION`

Why stage-adjusted threshold:
- allow earlier lightweight hints but avoid late-stage unnecessary interruptions.

## 4. Concepts explained

- `rules fallback`: deterministic capability path when model is unavailable.
- `policy gate`: maturity checks (session age/progress/step/fields) before intervention.
- `attention budget`: anti-spam controls across interventions.
- `personalization level`: confidence in whether recommendation is truly user-specific.

## 5. Data flow walkthrough

Input:

- request `context`
- tenant capabilities config
- optional ML result

Transform:

- derive risk/intent scores
- apply stage + policy + budget guardrails

Output:

- action + message + confidence + metadata (`riskScore`, `stage`, `policy`, recommendations)

Next consumer:

- orchestrator wraps into canonical decision response.

## 6. Hidden assumptions

1. context includes enough behavioral metrics for risk scoring.
2. market normalization to three buckets is sufficient for current rollout.
3. provided thresholds are calibrated for demo behavior.

## 7. Improvements

1. externalize catalog schema to dedicated product service contract.
2. add per-market policy threshold presets validated in CI.
3. add counterfactual logging for “what would have triggered next”.

## 8. Beginner mistakes to avoid

1. lowering thresholds without adjusting maturity gates.
2. returning action without checking attention budget.
3. claiming highly personalized card-fit when evidence signals are empty.

## 9. Mental model

This file is a safety-aware recommendation assistant:

- it predicts where the user needs support
- but only intervenes when context maturity and UX constraints allow it

## 10. Simple analogy

Think of an in-store advisor:

- suggest product matches at the entrance (card-fit)
- offer help if shopper seems stuck (abandonment)
- give quality checks when form details look inconsistent (quality guidance)
- never interrupt too often (attention budget)
