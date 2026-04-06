# Line-by-Line Deep Dive: `gateway/src/services/mlDecisionPolicy.js`

File: [mlDecisionPolicy.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/services/mlDecisionPolicy.js)

## 1. High-level overview

This file is the ML-first action policy layer in gateway. It does not render UI and does not call Mongo directly. Its job is:

1. score candidate actions with expected reward
2. filter unsafe actions with guardrails
3. select one action (greedy or epsilon exploration)
4. return traceable decision metadata for orchestrator

In architecture terms, this is the policy brain between feature context and final action arbitration.

## 2. File flow

Entry points:

- `decideWithPolicy(params, deps)` is the public runtime API
- `scoreActions(...)` is the main internal scorer
- `applyGuardrails(...)` is the hard safety gate

Execution order:

1. merge runtime config + defaults (`resolvePolicyConfig`)
2. rollout check (`shouldUsePolicy`)
3. evaluate all allowed actions (`scoreActions`)
4. discard invalid/low-confidence actions
5. choose greedy best or exploration candidate
6. return chosen action + full scoreboard

## 3. Block-by-block explanation

### Lines 8-10: action space and intervention set

- `ACTION_SPACE` defines model policy outputs.
- `INTERVENTION_ACTIONS` defines which actions consume attention budget/cooldown.

Why this matters:
- policy needs a closed action space to compare actions consistently.
- only intervention actions should be budget-limited; `NONE` should always be allowed.

### Lines 11-70: default policy config

What it provides:

- feature flags (`enabled`, `killSwitch`)
- rollout controls (`mode`, `hybridTrafficPercent`, `rollout`)
- exploration (`epsilon`)
- action confidence gates
- reward/penalty weights
- UX-safe eligibility policy

Why this is config-first:
- markets can tune behavior without code changes.
- fails safe when config is partially missing.

If removed:
- missing config values would crash or produce undefined behavior.

### Lines 72-89: utility primitives (`hashString`, `clamp`, `toNumber`)

- deterministic hashing is used for rollout and exploration reproducibility.
- `toNumber` avoids NaN propagation from mixed payload typing.

Why deterministic hash over random:
- same session should not jump between rollout/explore states.

### Lines 91-140: `resolvePolicyConfig`

Purpose:
- deep-merges tenant capability config over defaults.

Why deep merge is required:
- nested maps like `rollout.byMarket` or `eligibility.byAction` must preserve defaults while allowing partial overrides.

Common bug if simplified to shallow merge:
- nested defaults disappear and guardrails silently weaken.

### Lines 142-164: confidence and action eligibility by request type

- `confidenceBand` maps numeric confidence to LOW/MEDIUM/HIGH.
- `phaseForPolicy` resolves phase defaults (`card_fit -> pre_form`).
- `allowedActionsForRequest` constrains candidate actions by capability.

Why this is critical:
- prevents impossible action types in the wrong phase.

### Lines 166-181: scope and phase guardrails

- `scopeAllowsAction` enforces scope contract at action level.
- `actionAllowedByPhase` blocks card-fit in `in_form` mode.

If this is bypassed:
- PAGE actions can leak into FIELD contexts and produce invalid UX contracts.

### Lines 183-208: market normalization and rollout percent

- normalizes market keys (`UK/GB`, `US/USA`, `IN`) for config lookup.
- resolves final rollout percentage with precedence:
  1. global default
  2. tenant override
  3. market override

Why precedence order matters:
- enables global default while still allowing fine-grained rollout control.

### Lines 210-223: eligibility policy checks

- uses interaction maturity signals (`session_age_ms`, `progress_ratio`, `step_index`, `fields_touched`, `keystrokes`).

Why this exists:
- avoids nonsensical interventions too early in form journey.

### Lines 225-262: `applyGuardrails` (hard safety gate)

Guardrails enforced in this order:

1. known action only
2. phase validity
3. scope validity
4. eligibility policy
5. attention budget
6. cooldown

Design reason:
- guardrails should reject fast with specific reason codes (`unknown_action`, `cooldown`, etc.) for debugability.

If this function is weakened:
- intervention spam risk and scope violations increase immediately.

### Lines 264-287: normalization + rollout/exploration decisions

- `normalizePolicyAction` maps `NONE` -> `NO_ACTION` for platform contract.
- `shouldUsePolicy` applies mode + kill switch + rollout bucket.
- `shouldExplore` uses deterministic epsilon-greedy draw.

Why deterministic exploration:
- reproducible test and analytics behavior per request/session.

### Lines 289-369: `scoreActions`

For each candidate action:

1. call ai-service with `decision_type: policy` and `candidate_action`
2. read `expected_reward`
3. compute confidence threshold per action
4. apply guardrails
5. return scored row with `valid` and `blockedBy`

Why score all actions:
- ML-first policy is argmax over action space, not threshold on one risk score.

### Lines 371-430: `decideWithPolicy`

Runtime decision algorithm:

1. check rollout eligibility
2. score all actions
3. keep only valid scored actions
4. sort by expected reward descending
5. choose best or explore alternative
6. return `applied: true` with scoreboard + reason metadata

Important output fields:

- `selectedBy`: `greedy` vs `explore`
- `scoreBoard`: every action’s score/validity
- `message`: config-driven copy

## 4. Concepts explained

- `expected_reward`: model estimate of utility for a specific action in current context.
- `epsilon-greedy`: usually pick best action, sometimes explore to collect better data.
- `guardrail`: deterministic safety filter that can block model-chosen actions.
- `attention budget`: max interventions and cooldown to protect UX.

## 5. Data flow walkthrough

Input:

- request context from gateway pipeline
- capabilities config
- ai-service predictor dependency

Transform:

- action scoring -> confidence/guardrail filtering -> action selection

Output:

- selected action + expected reward + full alternative scoreboard

Next consumer:

- `pipelineOrchestrator.js`, which merges policy result with rules, experiments, and message handling.

## 6. Hidden assumptions

1. ai-service policy model returns calibrated `expected_reward`.
2. `context` already contains intervention stats for budget/cooldown.
3. config values are numeric where expected.

## 7. Improvements

1. Add per-action latency in scoreboard for model debugging.
2. Add monotonic guard tests for rollout precedence.
3. Add optional probability calibration layer for policy confidence.

## 8. Beginner mistakes to avoid

1. Treating `NONE` and `NO_ACTION` as interchangeable everywhere.
2. Removing eligibility checks and relying only on model confidence.
3. Introducing non-deterministic randomness in rollout/exploration.

## 9. Mental model

This file is a tournament referee:

- every action gets a score
- unsafe players are disqualified
- highest valid score wins
- sometimes a controlled underdog is tested for learning

## 10. Simple analogy

Imagine choosing a route in navigation:

- model estimates travel time for each route (action score)
- safety rules remove closed roads (guardrails)
- app picks fastest safe route (greedy)
- occasionally tests another safe route to learn better traffic patterns (exploration)
