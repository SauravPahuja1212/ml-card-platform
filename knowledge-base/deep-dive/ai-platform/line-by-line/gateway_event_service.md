# Line-by-Line Deep Dive: `gateway/src/services/eventService.js`

File: [eventService.js](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-platform/gateway/src/services/eventService.js)

## 1. High-level purpose

This file converts incoming event payloads into a canonical interaction record and writes them to MongoDB.
It also derives training-friendly labels at ingestion time.

## 2. Block-by-block with line ranges

### Lines 1-9: module setup

- `use strict` enables stricter JS runtime behavior.
- imports `uuid` for event IDs and `getDb` for Mongo access.
- `indexesCreated` tracks one-time index creation.

Why this matters:
- strict mode prevents silent JS quirks.
- UUID avoids ID collisions across distributed writes.

If removed:
- no deterministic event identifier contract and weaker runtime safety.

### Lines 11-21: `toNumber` and `toBool`

- normalizes loosely-typed input to numeric/boolean.

Why it is written this way:
- SDK/UI payloads can include strings (`"1"`, `"true"`).
- training data should not be polluted by type inconsistencies.

If changed to direct casts without guards:
- `NaN` and malformed values can propagate silently.

### Lines 23-38: `normalizeFeatures(payload)`

What it does:
- prioritizes `payload.features` if present, otherwise legacy top-level keys.
- clamps values to safe ranges (`>=0`, `progress_ratio` in `[0,1]`, `step_index >= 1`).

Why:
- supports backward compatibility while standardizing to one shape.
- protects models from impossible values.

Edge cases handled:
- missing keys -> default 0/null
- negative values -> clamped to 0

### Lines 40-62: `deriveEventLabels(eventType, normalizedInteraction)`

What it does:
- computes `completion`, `drop_off`, `assist_success`, `struggle`, `smooth_completion`.

Why each label exists:
- `completion/drop_off`: true supervision targets.
- `assist_success`: future intervention-effectiveness modeling.
- `struggle/smooth_completion`: behavior cohorts for diagnostics.

Potential caveat:
- `assist_success` only captures correlation, not strict causality.

### Lines 64-104: `normalizeEventPayload(eventData, now)`

This is the canonical schema builder.

Key logic:

1. payload extraction (`line 65`)
2. normalized feature map (`line 66`)
3. event-type fallback handling (`lines 67-73`)
4. action flag harmonization (`lines 74-82`)
5. timestamp sanitization (`lines 86-88`)
6. canonical `interaction` object assembly (`lines 90-100`)
7. label derivation (`line 102`)

Why timestamp sanitization matters:
- invalid timestamps are replaced with server time, preventing invalid date writes.

### Lines 106-113: `ensureIndexes(collection)`

Creates indexes once:

- `(tenantId, journey, timestamp)`
- `(tenantId, sessionId)`
- `(tenantId, eventType, timestamp)`
- unique `requestId`

Why:
- fast read patterns for analytics/retraining.
- duplicate protection for idempotent ingestion via requestId.

If unique requestId index removed:
- retries could duplicate logical events.

### Lines 122-147: `insertEvent(eventData)`

Flow:

1. get DB and collection
2. ensure indexes
3. generate eventId
4. normalize payload and labels
5. assemble document
6. insert one document
7. return inserted structure

Why raw payload is still stored:
- preserves original input for debugging and compatibility while canonical interaction is primary for ML.

### Lines 149-154: `_resetIndexState` and exports

- reset helper used in tests.
- exports `normalizeEventPayload` for testability.

Why this pattern is good:
- deterministic unit tests for normalization logic.

## 3. Data flow summary

Input:

- raw event JSON from `/events`

Transform:

- type normalization -> canonical interaction -> label derivation

Output:

- Mongo `events` document with:
  - raw `payload`
  - normalized `interaction`
  - derived `labels`

## 4. Hidden assumptions

1. `sessionId` quality is high.
2. event order does not need strict sequencing at write time.
3. derived label thresholds (`struggle`, `smooth_completion`) are acceptable defaults.

## 5. Improvements

1. Add `event_schema_version` in stored doc.
2. Add optional strict mode that rejects suspicious values instead of warning-only.
3. Add dedupe key beyond requestId for clients that retry without preserving request id.

## 6. Beginner mental model

This file is a "data intake nurse":

- checks raw patient info
- standardizes measurements
- records diagnosis tags
- stores full chart for future treatment/training

