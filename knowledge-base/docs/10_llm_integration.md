# 10 LLM Integration

## Purpose and audience

For teams planning future LLM augmentation while preserving deterministic decision safety.

## Current state

The platform is currently structured around classical ML + rules for action selection. LLM is an extension area, not a runtime dependency.

## Recommended integration boundaries

- do not let LLM directly pick actions without guardrails
- use LLM for copy enrichment or explanation templates
- sanitize context before prompts (PII/protected fields)
- enforce strict response schemas and fallback messages

## Safe first implementations

- personalized tooltip phrasing by locale/tone policy
- summarizing top factors into user-friendly language for internal tools
- support-assistant workflows for operations teams

## Unsafe patterns to avoid

- free-form LLM responses rendered directly to user
- sending raw customer PII into prompts
- bypassing scope and lifecycle constraints

## Architecture suggestion

```text
Decision action selected by deterministic pipeline
  -> optional LLM copy refinement service
  -> validated, policy-compliant final message
```

## Why this matters

LLM can improve communication quality, but decision safety must remain deterministic and auditable.
