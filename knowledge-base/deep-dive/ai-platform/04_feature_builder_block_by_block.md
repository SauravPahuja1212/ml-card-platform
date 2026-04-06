# 04 Feature Builder (Cross-Language Consistency)

This batch covers:

- `ai-platform/feature-builder/feature_spec.json`
- `ai-platform/feature-builder/index.js`
- `ai-platform/feature-builder/python/feature_builder.py`
- `ai-platform/gateway/src/pipeline/featureBuilderFallback.js`

This is the most important anti-drift layer in the repository.

---

## 1. High-level purpose

Feature builders convert raw user interaction context into model-ready numeric vectors.

If feature logic differs between training and inference, you get silent model failure even when code "runs".

---

## 2. `feature_spec.json` explained

### Why this file exists

It is the contract for:

- feature version (`feature_version`)
- strict ordered feature list (`base_features` + `derived_features`)

Models rely on order, not just names.

### Key fields

- `feature_version: fb_v2`
- `base_features`: raw/contextual stable features
- `derived_features`: engineered behavioral features

### If you change this file

You must do all of these:

1. update Node and Python builders
2. retrain models
3. publish new artifact versions
4. validate inference and training compatibility

---

## 3. `index.js` (Node builder) block-by-block

### A. Spec loading

- Reads JSON spec from disk.
- Why: avoids hardcoded feature order in code.

### B. Numeric coercion helpers

- `toNumber(value, fallback)`
- Why: request payloads can have strings/nulls.

### C. Context helpers

- `inferFieldName()`
- `fieldTypeCode()`
- `phaseCode()`

These convert textual context into stable numeric categories.

### D. `buildFeatureMap(context, scope)`

This is the core transformation.

Input examples:

- `time_spent`, `keystrokes`, `backspaces`, `focus_count`
- `errors`, `progress_ratio`, `step_index`, `session_age_ms`
- `consecutive_valid_inputs`, `phase`, `field`

Derived formulas:

1. `hesitation_score = time_spent + backspaces * 2`
- Intuition: long dwell + correction pressure means hesitation.

2. `typing_speed = keystrokes / max(time_spent, 1)`
- Prevents division-by-zero.
- Lower speed can indicate friction.

3. `error_ratio = backspaces / max(keystrokes, 1)`
- Correction intensity signal.

4. `progress_rate = progress_ratio / max(session_age_seconds, 1)`
- How quickly user progresses.

5. `focus_intensity = focus_count / max(keystrokes, 1)`
- Frequent refocus with low typing can indicate uncertainty.

6. `focus_switch_rate = focus_count / max(time_spent, 1)`
- Time-normalized switching behavior.

7. `stability_score = consecutive_valid_inputs / max(keystrokes, 1)`
- Higher means cleaner input streaks.

### E. `validateFeatureInputs(context)`

Generates warnings/errors for suspicious data:

- time spent but zero keystrokes
- backspaces greater than keystrokes
- outlier ranges
- invalid progress ratio

Why:
- data quality visibility
- easier debugging
- future drift alerts

### F. `buildFeatureVector(context, scope)`

Returns:

- ordered vector
- feature names
- full feature map
- raw vs derived split
- validation status

Why raw/derived split helps:
- debug panels can explain "what we observed" vs "what we inferred".

---

## 4. Python builder parity (`feature_builder.py`)

This file mirrors Node logic.

### Why mirror instead of reuse JS directly?

Training code is Python-native. Direct JS reuse would add operational complexity.

### Critical requirement

Any formula update in Node must be mirrored in Python.

### Safety function

`validate_feature_inputs(...)` mirrors warning semantics.

---

## 5. Gateway fallback builder

`featureBuilderFallback.js` exists for deployment layouts where monorepo path import is unavailable.

### Risk

Fallback copy can drift from canonical implementation.

### Best practice

Keep dedicated tests that compare canonical and fallback outputs for identical contexts.

---

## 6. Data flow walkthrough

Input:

- context from `/decision`

Transform:

- normalization -> derived features -> ordered vector

Output:

- vector sent to model service
- map/validation attached to decision metadata for explainability

---

## 7. Hidden assumptions

1. `session_age_ms` and `progress_ratio` are meaningful and not stale.
2. `field` naming conventions stay reasonably stable.
3. numeric coercion fallback-to-zero is acceptable for missing values.

---

## 8. Common mistakes

1. Adding a new feature to JS only.
2. Changing formula without bumping feature version.
3. Reordering features in spec without retraining.
4. Ignoring validation warnings during demos/testing.

---

## 9. Mental model

Feature builder is the **translation layer** between human interaction behavior and model math.

---

## 10. Simple analogy

Raw context is like ingredients, feature builder is the recipe, and model is the oven.
If recipe differs between training and runtime, your cake never matches what you tested.

