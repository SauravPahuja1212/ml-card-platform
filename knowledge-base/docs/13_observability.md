# 13 Observability

## Purpose and audience

For SRE, platform, and ML teams responsible for reliability and intervention quality in production.

## Beginner explanation

Observability means you can answer three questions at any time:

- is the system healthy?
- what decisions is it making?
- are those decisions helping users?

## Observability layers

### Service health

- gateway uptime and latency
- ai-service uptime and inference latency
- database connectivity and saturation

### Decision quality

- action distribution by market/journey
- no-action rate
- intervention acceptance/dismissal
- reward trend and funnel metrics

### Model behavior

- confidence distribution drift
- top-factor distribution drift
- model version split
- shadow vs champion divergence

## Suggested dashboard slices

- tenant and market
- phase (`pre_form` / `in_form`)
- decision type (`card_fit`, `abandonment`, `quality_guidance`, `auto`)
- experiment id and variant

## Alerting examples

- p95 gateway latency exceeds SLO for 10 minutes
- model inference error rate > threshold
- sudden spike in `SHOW_NUDGE` rate
- drastic drop in completion after new model rollout

## Incident triage sequence

1. verify service health endpoints
2. inspect recent config/model changes
3. validate experiment split behavior
4. compare action mix before/after incident
5. use kill switch and rollback if needed

## Why this matters

Without strong observability, AI behavior may degrade silently while business metrics slowly decline.
