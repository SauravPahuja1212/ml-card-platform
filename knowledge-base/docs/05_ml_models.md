# 05 ML Models

## Purpose and audience

Use this document to understand model types, routing, and explainability in the serving layer.

## Beginner explanation

Different decisions need different models. We do not use one giant model for everything.

## Current model families

- policy reward model: estimates expected reward per candidate action
- drop-off/action models: estimate behavioral risk and confidence
- optional shadow model: challenger scoring for safe comparison

## Model serving flow

```text
Gateway request
  -> decision_type determines model route
  -> model service loads versioned artifact
  -> prediction + confidence + top factors returned
```

## Versioning strategy

- artifacts stored with versioned names, e.g. `model_v1.json`, `policy_model_v1.json`
- loader resolves latest available by type
- response carries model version for observability

## Explainability support

- top contributing features returned for linear models
- coefficients × feature values used for factor ranking
- metadata attached for demo and ops panel visibility

## Shadow mode

- challenger model scores run in parallel
- no customer-impacting action changes
- logs used for offline/online comparison before promotion

## Practical quality gates

Before promoting a new model version:

- latency within SLO
- stable confidence distribution
- no fairness/compliance regressions
- uplift over control baseline

## Why this matters

Model isolation and versioned routing reduce blast radius and make improvements auditable.
