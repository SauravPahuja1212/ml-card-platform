# On-Prem Deployment

## Purpose

Guide deployment in private datacenters or regulated internal environments.

## Deployment options

- Docker Compose: simpler non-HA environments
- Kubernetes/OpenShift: high availability and advanced operations

## Recommended architecture

- internal load balancer -> gateway replicas
- private service network for ai-service and DB
- internal registry for signed images
- enterprise secret vault integration

## Operational requirements

- backup/restore and disaster recovery tested
- centralized logs (ELK/Graylog/Splunk)
- metrics and alerts (Prometheus/Grafana)
- patching and vulnerability scanning process

## Rollout approach

1. deploy to staging namespace
2. execute smoke/integration tests
3. progressive production rollout
4. monitor action distribution and latency

## Why this matters

On-prem environments need explicit operational discipline because managed cloud controls are absent.
