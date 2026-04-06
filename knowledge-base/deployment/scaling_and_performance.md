# Scaling and Performance

## Purpose

Provide practical guidance for scaling the platform while preserving low-latency user interactions.

## Scaling model

- scale gateway horizontally for request throughput
- scale ai-service horizontally for model inference load
- optimize DB for write-heavy event streams

## Performance practices

- preload models at service startup
- cache static config/rule sets in memory with refresh TTL
- keep feature engineering lightweight and deterministic
- enforce downstream timeout budgets
- avoid synchronous non-critical writes in critical path

## Suggested SLOs

- gateway p95 decision latency < 300ms
- ai-service p95 inference latency < 120ms
- platform error rate < 1% (excluding client/network noise)

## Capacity planning inputs

- peak sessions per minute
- average decisions per session
- intervention strategy aggressiveness
- model complexity and artifact size

## Why this matters

Low latency is essential for in-form assistance to feel natural and non-disruptive.
