# Line-by-Line Deep Dive: `gateway/src/pipeline/pipelineOrchestrator.js`

File: [pipelineOrchestrator.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/pipeline/pipelineOrchestrator.js)

This file is the gateway decision brain.

## 1. High-level purpose

Take a validated request and produce one safe final decision by combining:

- feature engineering
- ML policy/model outputs
- rules and guardrails
- experiment assignment
- metadata for observability

## 2. Block-by-block explanation

### Lines 6-16: imports + default priority

What:
- imports feature builder, rule engine, experiments, tooltip service, policy service, fallback pre-acquisition services.

Why:
- orchestration should compose specialized modules, not reimplement them.

### Lines 18-45: `normalizeAction(raw)`

What:
- maps multiple action aliases (`show_help`, `intervene`, etc.) into canonical actions.

Why:
- historical model/rule outputs vary in naming; downstream UI/storage needs one contract.

Risk if changed badly:
- decision actions can become unrecognized and silently ignored by SDK/UI.

### Lines 47-64: confidence helpers

- `confidenceBand(score)` maps probability to `LOW|MEDIUM|HIGH`.
- `applyConfidenceGate(action, score)` suppresses non-`NO_ACTION` when confidence is not `HIGH`.

Why:
- prevents noisy interventions from uncertain predictions.

If removed:
- increased false-positive nudges/hints.

### Lines 66-92: priority and experiment id helpers

- resolves capability priority order from config.
- maps pre-acquisition decision type to experiment id.

Why:
- config-driven ranking and deterministic experiment linkage.

### Lines 117-143: `runPipeline` setup

What:
- extracts params, resolves market, builds features, infers default pre-acquisition scope.

Why:
- all downstream paths rely on normalized context and scope.

### Lines 145-185: `buildPreAcqResult` helper

What:
- central response constructor for pre-acquisition actions.
- applies confidence gate and packs metadata (`topFactors`, feature/debug data, suppression reason).

Why:
- avoids duplicated response-shaping code and inconsistent metadata.

### Lines 187-291: `decisionType === 'card_fit'`

Flow:

1. load experiments + capabilities config
2. assign deterministic variant
3. ask ML policy first (`decideWithPolicy`)
4. if policy applied:
   - build card recommendations from model+rules
   - return policy-tagged metadata
5. if policy not applied:
   - call model directly for card-fit context
   - fallback to deterministic recommendation builder

Why this two-stage pattern:
- policy-first supports ML-first objective.
- fallback prevents blank UX when model path fails.

### Lines 293-353: `decisionType === 'abandonment'`

- same pattern: policy-first then deterministic fallback (`evaluateAbandonment`).
- response includes decision type metadata and experiment variant.

### Lines 355-415: `decisionType === 'quality_guidance'`

- same pattern with `evaluateQualityGuidance` fallback.

### Lines 417 onward: `decisionType === 'auto'`

What:
- arbitration mode for in-form capabilities.

Flow:
1. try policy-first with `decisionType: auto`.
2. if policy applies, return selected action + full scoreboard.
3. else deterministic fallback by priority order.

Why:
- keeps robust behavior even when policy model unavailable.

### Classic/default model path (later section in file)

When not on pre-acquisition explicit routes:

1. call ai-service `/predict`
2. load rule/tooltip/experiment/capability configs
3. evaluate rules
4. decide whether rule is guardrail-only or overriding
5. resolve message (tooltip or model message)
6. assemble final result with scope and metadata

### Metadata payload rationale

Includes:

- `topFactors`
- `featureVersion`
- `rawFeatures`
- `derivedFeatures`
- `validation`
- `confidenceBand`
- `suppressedBy`
- `shadow`

Why:
- production debugging and demo explainability without extra backend calls.

## 3. Data flow summary

Input:

- tenant, journey, context, scope, phase, decision_type

Transform:

- build features -> policy/model scoring -> guardrails/rules -> message resolution

Output:

- canonical response action with scope-safe metadata

## 4. Hidden assumptions

1. config loader returns valid objects for each config type.
2. policy model scores are calibrated to meaningful confidence.
3. fallback deterministic paths are always available.

## 5. Improvements

1. Add explicit trace field indicating exact branch path taken.
2. Persist suppression reasons in analytics summaries by default.
3. Add unit tests for every action alias in normalizer.

## 6. Beginner analogy

This file is a hospital triage desk:

- ML gives probable recommendation.
- safety protocols can override uncertain advice.
- final instruction is issued only if safe and clear.

