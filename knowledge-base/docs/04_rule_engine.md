# 04 Rule Engine

## Purpose and audience

This document is for teams managing business constraints, governance, and deterministic fallback behavior.

## Beginner explanation

Rules are explicit instructions in JSON. They are not learned by the model. They enforce safety, compliance, and business intent.

## Rule structure

Typical rule fields:

- `id`
- `priority`
- `tenantId`
- `journey`
- `scope`
- `conditions`
- `action`
- `metadata`

## Evaluation order

1. scope pre-filter (fast reject)
2. condition evaluation
3. priority ordering
4. highest-priority winner

This prevents expensive condition checks on out-of-scope rules and reduces leakage.

## Scope-safe behavior

Rules only apply when scope matches requested context. A field rule cannot spill into unrelated fields.

## Rule responsibilities in ML-first world

Rules should act as guardrails and fallback, not as the primary optimization engine.

Recommended responsibilities:

- hard business constraints
- strict UX safety boundaries
- deterministic fallbacks when model fails

## What not to do

- encode fine-grained optimization logic as dozens of threshold rules
- duplicate model scoring logic in conditions
- return actions the UI cannot safely render

## Example from this repo

- evaluator: `gateway/src/rules/conditionEvaluator.js`
- engine: `gateway/src/rules/ruleEngine.js`
- scope validator: `gateway/src/rules/scopeValidator.js`

## Why this matters

Rules provide immediate control in production incidents and policy updates, without retraining cycles.
