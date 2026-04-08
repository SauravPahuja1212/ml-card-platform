# 06 Feature Engineering

## Purpose and audience

For engineers building inference and training pipelines that must remain consistent over time.

## Beginner explanation

Raw clicks and keystrokes are not enough. Features convert behavior into stable numeric signals for models.

## Design requirements

- deterministic outputs from same input
- stateless transformations for low-latency inference
- training and inference parity
- explicit feature versioning

## Implemented feature families

Raw/base:

- `time_spent`
- `keystrokes`
- `backspaces`
- `focus_count`
- `errors`
- `progress_ratio`
- `step_index`
- `field_type_code`
- `session_age_seconds`

Derived:

- `hesitation_score`
- `typing_speed`
- `error_ratio`
- `progress_rate`
- `focus_intensity`

## Version contract

- canonical spec: `feature-builder/feature_spec.json`
- Node implementation: `feature-builder/index.js`
- Java implementation: `ai-service-java/src/main/java/com/amex/aiplatform/aiservice/feature/FeatureBuilder.java`
- current feature version: `fb_v1`

## Validation checklist

- same feature order in training and inference
- no missing feature fallback to NaN
- bounded values where required
- backward compatibility for older model artifacts

## Common failure mode

If training uses one feature order and inference uses another, model outputs are unreliable even if service appears healthy.

## Why this matters

Feature engineering quality is often more important than model complexity for real production outcomes.
