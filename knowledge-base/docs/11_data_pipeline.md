# 11 Data Pipeline

## Purpose and audience

For platform engineers and ML engineers designing telemetry, attribution, and retraining datasets.

## Beginner explanation

The platform improves over time by learning from event logs, decisions, and outcomes.

## Data entities

- events: granular user interactions
- decisions: chosen action plus model/rule metadata
- outcomes: completion and quality proxies
- experiments: variant identity for attribution

## Ingestion path

```text
SDK trackEvent/getDecision
  -> Gateway routes
  -> Mongo persistence
  -> Training extraction scripts
```

## Schema consistency requirements

- stable field names and types across markets
- explicit `sessionId`, `tenantId`, `journey`, `phase`
- explicit feature version in decision records
- outcome updates linked to prior decisions

## Data quality checks

- missingness checks for critical fields
- duplicate session/event detection
- outlier detection for behavior metrics
- reward distribution monitoring

## Practical dataset for policy training

Each row should include:

- context feature snapshot
- action taken
- experiment variant
- observed outcome metrics
- computed reward

## Why this matters

A strong data pipeline is what converts a static model demo into a continuously improving decision system.
