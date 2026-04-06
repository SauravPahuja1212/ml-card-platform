# Environment Config

## Purpose

Document how runtime behavior is controlled safely across environments.

## Key configuration classes

- service endpoints (`AI_SERVICE_URL`, DB URI)
- auth/secrets (`GATEWAY_API_KEY`)
- model settings (`MODEL_PATH`, shadow mode flags)
- rollout flags (`FEATURE_FLAGS`, capability toggles)
- operational knobs (timeouts, cooldowns, attention budget)
- retraining/reload vars (`AI_MODEL_RELOAD_URL`, `MODEL_RELOAD_KEY`)

## Repo templates

- `ai-platform/configs/local.env`
- `ai-platform/configs/dev.env`
- `ai-platform/configs/qa.env`
- `ai-platform/configs/production.env`

## Best practices

- never commit secret values
- keep defaults conservative (features OFF)
- validate config schema during startup
- separate environment config from business config JSON

## Validation checklist

- all required env vars present
- secret references resolve successfully
- gateway/ai-service config compatibility verified
- retraining job env (Mongo URI, reload URL/key) validated

## Why this matters

Configuration mistakes are a top cause of production incidents; explicit configuration governance reduces that risk.
