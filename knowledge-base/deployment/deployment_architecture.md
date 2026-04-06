# Deployment Architecture

## Purpose

Define network and service boundaries for secure and scalable deployment.

## Recommended architecture

```text
Public Client
  -> CDN / WAF / Load Balancer
  -> Gateway Service (autoscaled)
      -> AI Service (private)
      -> Data Store (private)
      -> Metrics/Logging stack
```

## Key design choices

- only gateway exposed externally
- internal mTLS or private networking for service-to-service calls
- independent autoscaling for gateway and ai-service
- centralized observability pipeline

## Stateful vs stateless

- gateway and ai-service are stateless and horizontally scalable
- database is stateful and must use backup/restore policy

## Security boundaries

- isolate prod from non-prod at network/project/account level
- secrets injected at runtime from secure manager
- deny-by-default security groups/firewall rules

## Failure domains

- gateway failure should not corrupt data
- ai-service failure should degrade to deterministic fallback via gateway
- db failure should trigger immediate alert and incident runbook

## Why this matters

Good deployment architecture reduces blast radius and improves recovery speed.
