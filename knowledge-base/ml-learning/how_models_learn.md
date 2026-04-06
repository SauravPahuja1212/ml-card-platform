# How Models Learn

## Purpose

Explain model learning in practical terms used by this platform.

## Simple intuition

A model improves by comparing its predictions with real outcomes and adjusting internal weights.

## Learning loop in this project

1. capture context + action + outcome.
2. compute reward and labels.
3. train model on historical rows.
4. evaluate against holdout data.
5. deploy as shadow/hybrid.
6. measure online performance.
7. promote or rollback.

## What a training row looks like

- context features (`time_spent`, `backspaces`, etc.)
- action taken (`SHOW_TOOLTIP`, etc.)
- outcome metrics (`completion`, `activation`)
- computed reward

## Why feedback quality matters

Bad labels create bad models. If outcomes are delayed or missing, policy learning drifts toward noisy behavior.

## Practical checks

- ensure outcome joins are correct by `sessionId/requestId`
- check class/reward distribution skew
- monitor recency of training data window

## Common mistake

Training on synthetic-only data for too long. Synthetic data is useful for bootstrapping, but production quality requires real logged outcomes.
