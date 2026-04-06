# 08 Production Hardening and Upgrade Playbook

This batch explains how to safely evolve the platform in production.

---

## 1. What "production-grade" means here

1. Safe by default (scope, cooldown, budget, confidence gating).
2. Observable (decision and outcome telemetry are auditable).
3. Reproducible training and promotion.
4. Config-driven market rollout and kill switches.
5. Backward-compatible integration contracts.

---

## 2. Change playbooks

### Playbook A: Add a new behavioral feature

1. Update shared feature spec (`feature_spec.json`).
2. Update Node and Python builders.
3. Update fallback builder.
4. Add/adjust tests.
5. Retrain models.
6. Bump model versions and deploy.
7. Monitor validation warnings and score distributions.

### Playbook B: Add a new action

1. Add action normalization in gateway orchestrator.
2. Add action to policy action-space and guardrails.
3. Add frontend-safe handling contract.
4. Add config entries (messages, penalties, thresholds).
5. Add tests for routing + suppression behavior.

### Playbook C: Tighten intervention safety

1. Increase min confidence or action-specific thresholds.
2. Increase cooldown / lower max interventions.
3. Tune eligibility by phase/progress/step.
4. Validate with real-behavior e2e scenarios.

---

## 3. Runtime monitoring checklist

Monitor continuously:

1. gateway p95/p99 latency
2. ai-service error/timeout rates
3. intervention rate per session
4. confidence band distribution by market
5. model score drift over time
6. uplift deltas vs baseline cohort

---

## 4. Data quality checklist

1. % events with valid canonical interaction schema
2. % sessions with observed outcomes
3. validation warnings trend (`suspicious:*`, `outlier:*`)
4. ratio of suppressed interventions (`suppressedBy=low_confidence`)

---

## 5. Rollout strategy (recommended)

1. Shadow mode for new model version.
2. Hybrid small traffic share per market.
3. Progressive ramp with conversion and complaint monitoring.
4. Fast rollback path:
   - model rollback
   - capability kill switch
   - market-level disable flag

---

## 6. Common production incidents and response

### Incident: sudden intervention spike

Likely causes:

- config threshold accidentally lowered
- feature drift causing inflated scores

Immediate response:

1. enable kill switch or lower rollout percent
2. inspect recent config/model deployments
3. compare feature validation warning trend

### Incident: model appears "silent" (always NO_ACTION)

Likely causes:

- too strict confidence threshold
- missing context fields defaulting to low scores
- policy rollout set to 0%

Immediate response:

1. inspect confidence band distribution
2. inspect policy applicability logs (`applied=false` reasons)
3. verify capability config and request context completeness

---

## 7. Technical debt to track

1. fallback feature builder drift risk
2. session-level outcome attribution granularity
3. richer model explainability (SHAP path)
4. stricter data contracts at SDK ingestion boundary

---

## 8. Mental model

Production hardening is not one feature. It is a continuous control loop:

- detect
- diagnose
- contain
- fix
- learn

