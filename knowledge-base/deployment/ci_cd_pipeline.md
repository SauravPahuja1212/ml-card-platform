# CI/CD Pipeline

## Pipeline goals

- prevent broken code/config from reaching production
- standardize build/test/deploy behavior
- make rollback fast when incidents happen

## Recommended stages

1. source checks (lint, static checks)
2. unit tests (gateway, ai-service-java, ai-sdk, demo-app)
3. integration checks (docker compose + health)
4. optional e2e checks
5. model validation train job (offline metrics and artifact generation)
6. build immutable container images
7. deploy to target environment with approvals
8. post-deploy verification and automated rollback gates

## Example flow

```text
Git push -> CI build -> tests -> image publish -> deploy -> health checks -> monitor
```

## Artifact strategy

- image tags include git SHA and release tag
- model artifacts versioned and traceable
- release notes include config/model changes

## Why this matters

A mature CI/CD pipeline is the backbone of production-grade AI platform delivery.

## Model pipeline in CI/CD

- train candidate models in dedicated pipeline/job
- publish versioned artifacts to artifact store
- gate promotion on offline + online validation
- keep previous champion artifact for immediate rollback
