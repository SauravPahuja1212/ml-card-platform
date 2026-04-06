# Rollback Strategy

## Purpose

Enable rapid and safe rollback for model, config, or deployment incidents.

## Rollback layers

1. feature rollback: disable capability via market config
2. model rollback: switch artifact version to prior champion
3. deployment rollback: revert service image tag

## Recommended incident sequence

1. detect issue via monitoring/feedback
2. immediately reduce exposure (kill switch)
3. identify root layer (config/model/code)
4. execute targeted rollback
5. validate post-rollback metrics
6. document incident and prevention actions

## Decision matrix

- UX issue but services healthy: feature/config rollback first
- prediction quality regression: model rollback first
- service instability: deployment rollback first

## Verification after rollback

- health endpoints green
- expected action mix restored
- business KPIs stabilize
- no new error spikes

## Why this matters

Fast rollback is critical for customer trust and production resilience in adaptive systems.
