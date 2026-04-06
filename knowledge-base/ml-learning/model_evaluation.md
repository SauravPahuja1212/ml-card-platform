# Model Evaluation

## Purpose

Provide an evaluation framework beyond a single metric.

## Offline evaluation

- classification metrics: accuracy, precision, recall, confusion matrix
- calibration checks: predicted confidence vs observed outcomes
- segment analysis: market/journey slices

## Online evaluation

- business metrics: completion, weighted funnel quality
- operational metrics: latency/error rates
- behavioral metrics: intervention acceptance and dismissal

## Decision-policy evaluation

For policy models, compare expected reward and realized reward trends by variant, not just classification accuracy.

## Promotion criteria template

Promote when:

- no technical regression
- clear business uplift
- intervention rate remains within UX-safe bounds

## Why this matters

Good offline metrics with poor online behavior still means failure. Evaluation must cover both dimensions.
