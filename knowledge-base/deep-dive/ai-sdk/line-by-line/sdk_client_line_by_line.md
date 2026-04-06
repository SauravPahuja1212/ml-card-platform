# Line-by-Line Deep Dive: `src/client.ts`

File: [client.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/client.ts)

## 1. High-level purpose

`SidecarClient` is the SDK’s API transport wrapper for sidecar endpoints.

It ensures:

- tenant/auth headers are always injected
- outbound payload shape is consistent
- basic PII key stripping occurs before send

## 2. Block-by-block walkthrough

### Lines 10-21: PII helper

- `PII_FIELDS` defines blocked key names.
- `stripPii(obj)` omits those keys.

Why this exists:
- defense layer against accidental direct user-identifiable fields in payload.

Limitation:
- shallow traversal only for one object level per invocation.

### Lines 28-33: constructor

Stores immutable config.

### Lines 35-41: `authHeaders()`

Builds request headers with:

- content type
- tenant header
- API key header

Why centralized:
- avoids inconsistent auth handling between endpoints.

### Lines 47-59: `trackEvent(payload)`

Flow:

1. strip PII from root payload object
2. strip PII from nested `payload.payload`
3. inject `tenantId`
4. call `fetchJson` on `/events`

Why this is useful:
- event ingestion contract stays uniform across all consumers.

### Lines 65-76: `getDecision(payload)`

Flow:

1. inject `tenantId`
2. send request to `/decision`
3. parse/throw via shared HTTP wrapper

## 3. Behavior notes

1. no retries in client layer
2. errors bubble as `SidecarError` from `fetchJson`
3. no logging side effects in SDK transport

## 4. Hidden assumptions

1. `baseUrl` already points to gateway root.
2. gateway accepts `X-Tenant-ID` and `X-API-Key` headers.
3. payloads are serializable to JSON.

## 5. Risk if modified incorrectly

1. removing tenant injection breaks multi-tenant isolation.
2. changing header names breaks gateway auth middleware.
3. mutating caller payload objects can create hard-to-debug state bugs.

## 6. Mental model

`SidecarClient` is a strongly opinionated courier:

- always attaches identity envelope
- removes banned keys from package label
- delivers to fixed routes with predictable error handling
