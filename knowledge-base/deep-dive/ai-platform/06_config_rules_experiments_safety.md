# 06 Config, Rules, Experiments, and Safety Contracts

This batch covers configuration and contract files that control behavior without code changes.

---

## 1. Capability configs

Files:

- `/ai-platform/gateway/config/capabilities/default.json`
- `/ai-platform/gateway/config/capabilities/tenant-uk.json`
- `/ai-platform/gateway/config/capabilities/tenant-uk-bank.json`

### What they control

- ML-first policy enablement/rollout
- confidence thresholds
- intervention eligibility by action
- attention budget (`maxInterventionsPerSession`, `cooldownMs`)
- fallback capability thresholds/messages

### Why this design matters

Markets can enable/disable capabilities via config, not code forks.

### Risk if misconfigured

- too low thresholds -> noisy interventions
- too high thresholds -> no interventions
- inconsistent rollout -> hard-to-debug behavior differences

---

## 2. Rule configs

Files:

- `/ai-platform/gateway/config/rules/default.json`
- `/ai-platform/gateway/config/rules/tenant-uk-bank.json`

### Core fields per rule

- `id`
- `priority`
- `tenantId`
- `journey`
- `scope`
- `conditions`
- `action`
- `metadata`

### Why rules still exist in ML-first system

Rules are guardrails and deterministic fallback, not primary policy brain.

---

## 3. Experiment configs

Files:

- `/ai-platform/gateway/config/experiments/default.json`
- `/ai-platform/gateway/config/experiments/tenant-uk-bank.json`

### What they do

- define experiment IDs and variant distributions
- enable deterministic assignment using session-based hash

### Why deterministic assignment

A user/session should not switch variants between requests.

---

## 4. Tooltip configs

Files:

- `/ai-platform/gateway/config/tooltips/default.json`
- `/ai-platform/gateway/config/tooltips/tenant-uk-bank.json`

### Purpose

Maps `tooltipKey` to localized messages by market and severity level.

### Why this is separate from code

Messaging iteration should not require deployment.

---

## 5. Environment configs

Files:

- `/ai-platform/configs/local.env`
- `/ai-platform/configs/dev.env`
- `/ai-platform/configs/qa.env`
- `/ai-platform/configs/production.env`

These define runtime-specific values like DB URI and service URLs.

### Best practice

Never hardcode environment specifics in source files.

---

## 6. Container/deployment files

### `/ai-platform/docker-compose.yml`

Defines local stack wiring:

- MongoDB
- gateway
- ai-service
- shared volumes for model artifacts

### `/ai-platform/gateway/Dockerfile`
### `/ai-platform/ai-service/Dockerfile`

Define container build/runtime behavior.

---

## 7. API safety contract summary

Decision response must always include valid scope:

```json
{
  "scope": {
    "type": "FIELD|SECTION|PAGE|GLOBAL"
  }
}
```

Action contract must stay canonical and frontend-safe.

---

## 8. Hidden assumptions in config-driven architecture

1. Config loader always finds expected file shape.
2. Tenant IDs in request and config align exactly.
3. Market inference logic is consistent across services.

---

## 9. Common mistakes

1. Adding new action in config but not in action normalizer.
2. Creating experiment id in code but not in config.
3. Defining rules without valid scope.
4. Forgetting to update tenant-specific override when default changes.

---

## 10. Mental model and analogy

Mental model: config files are the **control panel** of the platform.

Analogy:

Code is the aircraft, config is air-traffic instruction. You can change route and speed safely without rebuilding the plane.

