# Line-by-Line Deep Dive: `src/types.ts` and `src/http.ts`

Files:

- [types.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/types.ts)
- [http.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/http.ts)

## 1. High-level role

These files define the SDK’s transport contracts and low-level HTTP behavior.

If these contracts drift from gateway responses, every higher-level hook becomes unreliable.

## 2. `types.ts` key blocks

### Lines 2-7: `SidecarConfig`

Defines SDK bootstrap config.

Why required:
- no config means no tenant-aware secure calls.

### Lines 10-27: `BehavioralMetrics`

Base and optional context metrics.

Why optional fields are intentional:
- allows phased rollout of richer signals across journeys.

### Lines 44-49: `DecisionScope`

Core scope contract.

Why it matters:
- all downstream UI safety checks rely on this discriminated structure.

### Lines 51-67: `DecisionAction`

Union includes canonical actions, legacy aliases, and `string` fallback.

Why include `string`:
- forward compatibility with unknown new actions.

### Lines 68-92: `DecisionMetadata`

Extensible metadata bag with typed known keys.

Why this pattern:
- keeps debug/experiment fields additive without breaking callers.

### Lines 98-124: request/response contracts

- `DecisionRequest` shapes outbound payload.
- `DecisionResponse` shapes inbound payload.

Important nuance:
- response includes `scope` and risk fields; hooks may still suppress unsafe responses.

### Lines 130-142: `SidecarError`

Wraps HTTP failures with structured `status` + `body`.

Why it is written this way:
- tests and integrators can inspect status programmatically.

## 3. `http.ts` key blocks

### Lines 8-10: fetch and response handling

- performs raw fetch with provided options.

### Lines 11-19: non-2xx path

- tries parsing JSON body
- falls back to text
- throws `SidecarError`

Why body parsing fallback exists:
- gateway errors may be JSON or plain text.

### Lines 21-22: success JSON return

Returns typed parsed JSON.

## 4. What breaks if changed incorrectly

1. removing `SidecarError` throws breaks client tests and integration error handling.
2. narrowing action unions can break runtime compatibility with server-side changes.
3. changing scope type keys without syncing hooks causes false scope rejections.

## 5. Mental model

This pair is the SDK’s “language and protocol” layer:

- `types.ts` defines vocabulary
- `http.ts` defines how messages are exchanged and errors interpreted
