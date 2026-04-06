# 03 Decision Engine

## Purpose and audience

This document explains how one final decision is selected from context, model outputs, and guardrails.

## Beginner explanation

The decision engine asks: "Given this user context, what is the best safe action right now?"

It evaluates possible actions, blocks unsafe options, and returns one action (or `NO_ACTION`).

## Decision pipeline

```text
Input Context
  -> Build Features
  -> Score Candidate Actions
  -> Apply Guardrails and Rule Constraints
  -> Assign Experiment Variant
  -> Return Final Decision
```

## Candidate action space

- `SHOW_TOOLTIP`
- `MARK_OPTIONAL`
- `SHOW_NUDGE`
- `SHOW_CARD_FIT`
- `NONE` (normalized to no intervention)

## Scoring objective

Primary objective in policy mode:

```text
argmax_a E[reward | context, action=a]
```

where reward combines completion quality and user experience cost.

## Guardrails applied before final selection

- scope validity for action type
- phase validity (`pre_form` vs `in_form`)
- attention budget (`maxInterventionsPerSession`)
- cooldown (`min time between interventions`)

## Hybrid execution mode

Current rollout supports:

- `hybrid`: only a traffic slice uses ML-first policy
- `ml_first`: policy always considered first
- `rules_first`: policy bypassed, deterministic only

## Example decision trace

1. request arrives as `decision_type=auto`, `phase=in_form`
2. policy scorer evaluates all allowed actions
3. `SHOW_NUDGE` gets highest reward but fails cooldown
4. `SHOW_TOOLTIP` is next-highest valid action
5. response includes chosen action and alternative scores metadata

## Troubleshooting checklist

- if no interventions appear: verify feature flag and market override
- if noisy interventions appear: tighten attention budget/cooldown
- if policy ignored: check `ml_first_policy.enabled` and hybrid percentage
- if wrong scope render: inspect request scope and SDK scope filter

## Why this matters

This engine design allows measurable optimization while preserving user trust and operational control.
