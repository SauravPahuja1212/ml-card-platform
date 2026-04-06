# 02 Types and Contracts (Block-by-Block)

Primary file: [src/types.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/types.ts)

## 1. Why this file is critical

`types.ts` is the SDK contract boundary with gateway and React consumers.
Breaking type semantics here creates runtime bugs even when TypeScript compiles.

## 2. Contract groups

### 2.1 Configuration contracts

- `SidecarConfig` defines `baseUrl`, `tenantId`, optional `apiKey`.

Why it matters:
- SDK must inject tenant/auth information consistently.

### 2.2 Behavioral metrics contract

- `BehavioralMetrics` includes core behavior signals and optional session context signals.

Why optional extension fields exist:
- supports progressive enrichment (step/progress/session_age/intervention counters) without breaking older journeys.

### 2.3 Event contracts

- `EventPayload`, `EventResponse` define `/events` interaction.

Design choice:
- `tenantId` is not required in event payload because client injects it from config.

### 2.4 Decision contracts

- `DecisionScope`
- `DecisionAction` union
- `DecisionMetadata`
- `DecisionRequest`
- `DecisionResponse`

Important points:

1. scope allows `FIELD | SECTION | PAGE | GLOBAL`
2. action union includes canonical + legacy aliases + string fallback for forward compatibility
3. metadata is extensible (`[key: string]: unknown`)
4. `DecisionResponse.scope` can be `null` in type, but SDK runtime rejects unsafe scopes before exposing decisions

### 2.5 Error contract

- `SidecarError` carries HTTP status and parsed response body.

Why custom error is useful:
- calling applications and tests can branch on `status` without string parsing.

## 3. Risks when modifying this file

1. narrowing action union too aggressively breaks backward compatibility.
2. removing optional fields can break adapter logic expecting gradual context enrichment.
3. changing `DecisionResponse` shape without coordinating gateway causes subtle runtime null checks to fail.

## 4. Safe extension pattern

1. add new action/metadata field as optional first
2. keep old alias path until all consumers migrate
3. add/adjust SDK tests in `tests/unit/*`
4. update README and deep-dive docs with new behavior

## 5. Beginner tips

- type safety here protects integration boundaries, not just autocomplete.
- keep transport-facing types stable and additive whenever possible.
