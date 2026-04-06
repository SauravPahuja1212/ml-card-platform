# Model Training

## Purpose

Describe reproducible training practice used by this project.

## Training process

1. collect or generate dataset.
2. split train/validation.
3. build features using canonical builder.
4. fit model.
5. evaluate metrics.
6. save versioned artifact.
7. document data window + config.

## Scripts in repo

- `ai-platform/ai-service/train_model.py`
- `ai-platform/ai-service/train_policy_model.py`
- `ai-platform/training/train_policy_from_decisions.py`

## Practical output expectations

- model artifact (`*.pkl`)
- basic metrics log
- version identifier
- reproducible command and input source reference

## Common pitfalls

- forgetting feature version in training metadata
- evaluating on data leaked from train split
- promoting without online A/B validation

## Why this matters

A reproducible training process is essential for incident response and audit readiness.
