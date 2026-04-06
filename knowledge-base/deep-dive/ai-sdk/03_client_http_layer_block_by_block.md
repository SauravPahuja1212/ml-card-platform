# 03 Client and HTTP Layer (Block-by-Block)

Files:

- [src/http.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/http.ts)
- [src/client.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/client.ts)
- [src/index.ts](/Users/sauravpahuja/Documents/ML-Card-Proj/ai-sdk/src/index.ts)

## 1. `http.ts`

### What it does

`fetchJson<T>` wraps `fetch` and enforces:

1. parse JSON on success
2. throw `SidecarError` on non-2xx with parsed body/text fallback

### Why it exists

- centralizes transport error handling
- keeps `client.ts` focused on payload shaping

### What breaks if changed badly

- callers lose access to status/body details
- tests relying on `SidecarError` semantics fail

## 2. `client.ts`

### Module responsibilities

- inject tenant/auth headers in every request
- strip known PII keys before sending payloads
- expose two SDK-facing APIs:
  - `trackEvent(payload)`
  - `getDecision(payload)`

### Key blocks

1. `PII_FIELDS` + `stripPii`: first pass protection for outbound payload shaping
2. `authHeaders()`: ensures `X-Tenant-ID` and `X-API-Key` are always attached
3. `trackEvent`: injects `tenantId`, sanitizes root + nested payload
4. `getDecision`: injects `tenantId`, sends decision request

### Why this design

- app code should not manually add tenant/auth on every call
- outbound payload consistency improves observability and security posture

### Caveat

`stripPii` is shallow-per-object invocation; nested PII structures beyond one payload level are not deeply traversed. If deep object payloads are introduced, this function should become recursive.

## 3. `index.ts`

### What it does

- exports public API surface from one stable entry point
- provides `createClient(config)` factory

### Why this matters

- SDK consumers import from one package root instead of internal file paths.

## 4. Error and retry behavior

Current behavior:

- non-2xx => throw `SidecarError`
- network errors => throw raw fetch error
- no internal retry in SDK transport layer

Reason:
- keeps retry policy under journey/app control to avoid duplicate events and accidental request storms.

## 5. Safe extension examples

1. add new endpoint method in `SidecarClient`
2. preserve `authHeaders` and `tenantId` injection pattern
3. return typed response from `fetchJson<T>`
4. add unit tests with `msw`
