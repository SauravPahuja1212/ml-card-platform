# Decision Policy

## Beginner view

The platform chooses one best action for the current context, but only after safety checks.

## Rule-based vs ML-first

- Rule-based only: fixed thresholds decide everything
- ML-first: model predicts expected reward per action, then guardrails filter unsafe options
- Current state: hybrid rollout (`ml_first_policy`) with deterministic rollout controls (`percent/byMarket/byTenant`) and kill switch support
- Rules are guardrails by default (`rule_engine.guardrailOnly=true`) and are not the primary action chooser

## Action scoring logic

Objective:

```text
argmax_a E[reward | context, action=a]
```

Reward weights (default):

- completion: `0.35`
- approval proxy: `0.20`
- activation: `0.10`
- UX penalty: subtracted per action intensity

The policy model is scored for each candidate action:

- `SHOW_TOOLTIP`
- `MARK_OPTIONAL`
- `SHOW_NUDGE`
- `SHOW_CARD_FIT`
- `NONE`

## Guardrails

- Scope safety: action must be valid for `FIELD|SECTION|PAGE|GLOBAL`
- Phase safety: pre-form cannot trigger in-form-only actions
- Eligibility safety: interventions require minimum session maturity and interaction depth
- Attention budget: max interventions/session
- Cooldown: min delay between interventions
- Protected-feature exclusion at gateway boundary

## Exploration

Epsilon-greedy routing:

- 80% exploit best valid action
- 20% explore alternative valid action

## Fallback strategy

If model/policy cannot provide valid score:

1. Use deterministic capability logic
2. Use rules only as safety guardrails
3. Preserve no-op when uncertain

## Why this matters

- Enables continuous improvement from outcomes
- Keeps behavior safe and explainable
- Avoids brittle, threshold-only nudging
