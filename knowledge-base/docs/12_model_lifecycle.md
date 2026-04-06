# 12 Model Lifecycle

## Purpose and audience

For MLOps and platform teams managing training, promotion, rollback, and monitoring.

## Beginner explanation

Model lifecycle is the full path from data to production and back to retraining.

## Lifecycle stages

1. data preparation
2. training and evaluation
3. artifact versioning
4. deployment (shadow/hybrid/live)
5. monitoring and drift checks
6. retraining and re-promotion

## Repository scripts

- `ai-service/train_model.py`
- `ai-service/train_policy_model.py`
- `training/synthetic_train.py`
- `training/continuous_retrain.py`
- `training/train_policy_from_decisions.py`

## Promotion gates

- model metrics pass threshold
- calibration quality acceptable
- no latency regressions in inference
- no fairness/compliance blockers
- business KPI lift in experiment period

## Rollback triggers

- error rate spikes
- confidence collapse/drift
- adverse funnel impact
- policy violations or UX degradation

## Operational checklist

- keep changelog per model version
- log training data window and feature version
- preserve reproducible training command
- retain previous champion artifact for fast rollback

## Why this matters

Lifecycle discipline is what makes AI reliable in production, not just accurate in notebooks.
