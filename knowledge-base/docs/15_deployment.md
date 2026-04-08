# 15 Deployment

## Purpose and audience

For engineers deploying the sidecar platform across local, dev, qa, and production environments.

## Beginner explanation

You deploy gateway, model service, and storage as independent services. SDK is a package, not a backend service.

## Deployment units

- Gateway service (`ai-platform/gateway`)
- AI service (`ai-platform/ai-service-java`)
- Database (`mongodb` or managed equivalent)
- SDK package (`ai-sdk`) distribution
- Demo app (optional)

## Environment progression

- local: developer productivity and functional checks
- dev: integration and early experiments
- qa: release candidate hardening
- prod: controlled rollout and SLO-backed operations

## Deployment prerequisites

- versioned container images
- environment config and secrets
- health checks and probes
- alerting hooks
- rollback plan tested

## Verification checklist post-deploy

- `/health` endpoints healthy
- decision round-trip success from SDK
- expected experiment variant distribution
- baseline latency within SLO
- no unexpected spike in no-action or intervention rate

## Related runbooks

- `knowledge-base/deployment/aws_deployment.md`
- `knowledge-base/deployment/gcp_deployment.md`
- `knowledge-base/deployment/on_prem_deployment.md`
- `knowledge-base/deployment/rollback_strategy.md`

## Why this matters

Consistent deployment practice is what converts a demo architecture into production reliability.
