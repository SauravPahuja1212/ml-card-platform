# 09 Experimentation

## Purpose and audience

For teams running controlled rollouts and measuring intervention effectiveness.

## Beginner explanation

Experimentation means testing changes on a subset of users before full launch.

## What is experimented in this platform

- policy aggressiveness (action frequency)
- model version comparison
- action copy variants
- capability enablement by market/journey

## Deterministic assignment

Assignment is session-based and deterministic so users get consistent behavior across requests in the same session.

## Required event attribution fields

- `experiment_id`
- `variant`
- `selected_action`
- `outcome_metrics`
- `journey` and `market`

## Rollout pattern

1. shadow validation
2. low-percentage hybrid traffic
3. monitor guardrails + conversion metrics
4. increase ramp if stable
5. promote to default or rollback

## Decision criteria example

Promote only when:

- no error/latency regressions
- statistically meaningful uplift in weighted funnel quality
- acceptable intervention rate and dismissal rate

## Why this matters

Without experimentation, model updates become opinion-driven rather than evidence-driven.
