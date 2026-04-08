# Deployment Overview

## Purpose and audience

This document gives a deployment baseline for platform engineers and DevOps teams.

## Components to deploy

- Gateway API service (`ai-platform/gateway`)
- Model service (`ai-platform/ai-service-java`)
- Data store (MongoDB or managed equivalent)
- SDK package publishing pipeline (`ai-sdk`)
- optional demo app host (`demo-app`)

## Environment strategy

- local: Docker Compose and fast iteration
- dev: integration and early experiments
- qa: release candidate verification
- prod: controlled ramp and SLO-backed operations

## Baseline runtime topology

```text
Client -> SDK -> Gateway -> AI Service -> Database
```

Gateway should be public-facing. Model and DB services should remain private.

## Deployment invariants

- scope contract must remain unchanged
- market feature flags default OFF for new capabilities
- model artifacts must be versioned
- health endpoints must pass before traffic cutover

## Pre-deploy checklist

- container images tagged and immutable
- env vars and secrets validated
- migrations/config changes reviewed
- rollback plan verified

## Why this matters

A clear deployment overview avoids missing dependencies and reduces release risk.

## Related runbook

- `knowledge-base/deployment/model_storage_and_retraining.md`
