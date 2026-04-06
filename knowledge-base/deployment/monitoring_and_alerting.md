# Monitoring and Alerting

## Purpose

Define what to measure and when to alert for technical and decision-quality stability.

## Monitoring layers

### Technical health

- service uptime
- request latency percentiles
- error rates
- resource saturation

### Decision quality

- action distribution drift
- intervention acceptance/dismissal rates
- no-action trend
- weighted funnel quality

### Model health

- confidence drift
- top-factor drift
- model version adoption
- shadow/champion divergence

## Alert recommendations

- latency SLO breach sustained over window
- sudden spike in 5xx from gateway or ai-service
- abrupt action mix shift after deployment
- severe drop in completion in active variant

## Incident response hints

- correlate alerts with recent model/config deployments
- use market kill switches to reduce impact quickly
- rollback model/version if behavior regression is confirmed

## Why this matters

Alerting must include decision behavior, not just CPU/memory, for AI platforms.
