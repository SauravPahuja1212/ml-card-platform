# Design Document: AI Decisioning Sidecar Platform

## Overview

The AI Decisioning Sidecar Platform is a polyglot microservices system that runs independently alongside any frontend or backend product. It ingests behavioral events, serves real-time AI-driven decisions, stores data for ML training, and supports multi-tenant isolation across environments.

The platform is structured in four phases:
- **Phase 1**: API Gateway + Event Storage + end-to-end working flow (initial implementation)
- **Phase 2**: ML model integration in AI_Service
- **Phase 3**: Training pipeline
- **Phase 4**: JavaScript SDK

The design prioritizes clean service boundaries, schema-first contracts, and operational observability from day one.

### Key Design Decisions

- **Node.js (Fastify) for Gateway**: Low-latency HTTP orchestration, excellent JSON schema validation via `ajv`, and rich middleware ecosystem.
- **Python (FastAPI) for AI_Service**: Native ML ecosystem (scikit-learn, joblib), async-capable, and automatic OpenAPI docs.
- **MongoDB for Event_Store**: Flexible document model suits heterogeneous event payloads; native support for compound indexes on `tenantId`.
- **Docker Compose for local orchestration**: Single-command startup with named volumes and internal networking.
- **JSON Schema for shared contracts**: Language-agnostic, toolable, and enforceable at both Gateway and SDK layers.

---

## Architecture

### System Context

```mermaid
graph TD
    FE["Frontend Client\n(React / Mobile / Web)"]
    SDK["JavaScript SDK\n(/sdk)"]
    GW["Gateway\n(Node.js / Fastify)\n:3000"]
    AI["AI_Service\n(Python / FastAPI)\n:8000"]
    DB["Event_Store\n(MongoDB)\n:27017"]
    TP["Training_Pipeline\n(Python script)"]

    FE -->|"trackEvent / getDecision"| SDK
    SDK -->|"POST /events\nPOST /decision"| GW
    GW -->|"POST /predict"| AI
    GW -->|"read/write events\nread/write decisions"| DB
    TP -->|"read events\nwrite model artifact"| DB
    AI -->|"load model artifact"| TP
```

### Service Topology

| Service | Language | Framework | Port | Responsibility |
|---|---|---|---|---|
| Gateway | Node.js 20 | Fastify 4 | 3000 | Request routing, validation, rule overrides, logging |
| AI_Service | Python 3.11 | FastAPI | 8000 | Model loading, prediction serving, journey routing |
| Event_Store | MongoDB 7 | — | 27017 | Persistent storage for events and decisions |
| Training_Pipeline | Python 3.11 | script | — | Feature engineering, model training, artifact export |
| SDK | TypeScript | — | — | Client-side event tracking and decision fetching |

### Request Flow: Event Ingestion

```mermaid
sequenceDiagram
    participant C as Client / SDK
    participant G as Gateway
    participant DB as Event_Store

    C->>G: POST /events {tenantId, journey, sessionId, eventType, payload}
    G->>G: Attach requestId
    G->>G: Validate schema (JSON Schema)
    alt Validation fails
        G-->>C: HTTP 400 {errors[]}
    end
    G->>DB: Insert event document
    alt DB unavailable
        G-->>C: HTTP 503 {requestId, error}
    end
    G-->>C: HTTP 202 {eventId, requestId}
```

### Request Flow: Real-Time Decision

```mermaid
sequenceDiagram
    participant C as Client / SDK
    participant G as Gateway
    participant AI as AI_Service
    participant DB as Event_Store

    C->>G: POST /decision {tenantId, journey, context}
    G->>G: Attach requestId, start timer
    G->>G: Validate schema
    alt Validation fails
        G-->>C: HTTP 400 {errors[]}
    end
    G->>AI: POST /predict {tenantId, journey, context}
    alt AI_Service unavailable
        G-->>C: HTTP 503 {requestId, latencyMs}
    end
    AI-->>G: {score, confidence, action, model_version}
    G->>G: Apply Rule_Overrides (tenantId + journey)
    G->>DB: Insert decision document
    G->>G: Log requestId + latencyMs + model output
    G-->>C: HTTP 200 {action, message, confidence, model_version}
```

---

## Components and Interfaces

### Gateway (Node.js / Fastify)

**Responsibilities**: Request lifecycle management, schema validation, AI_Service proxy, rule override engine, structured logging, health check.

**Internal modules**:

```
/gateway
  /src
    server.js          # Fastify instance, plugin registration, startup
    config.js          # Env var loading with validation + exit on missing
    /routes
      events.js        # POST /events handler
      decision.js      # POST /decision handler
      health.js        # GET /health handler
    /middleware
      requestId.js     # UUID v4 attachment on every request
      logger.js        # Pino JSON logger configuration
    /validators
      eventSchema.js   # AJV JSON Schema for Event payload
      decisionSchema.js# AJV JSON Schema for Decision Request payload
    /services
      eventService.js  # MongoDB insert for events collection
      decisionService.js # MongoDB insert for decisions collection
      aiClient.js      # HTTP client to AI_Service /predict
    /rules
      overrideEngine.js# Rule_Override evaluation per tenantId + journey
    /db
      mongo.js         # MongoDB connection management
```

**Key interfaces**:

```typescript
// POST /events request body
interface EventPayload {
  tenantId: string;
  journey: string;
  sessionId: string;
  eventType: string;
  payload: Record<string, unknown>;
}

// POST /events response (202)
interface EventResponse {
  eventId: string;
  requestId: string;
}

// POST /decision request body
interface DecisionRequest {
  tenantId: string;
  journey: string;
  context: BehavioralMetrics;
}

// POST /decision response (200)
interface DecisionResponse {
  action: string;
  message: string;
  confidence: number; // 0–1
  model_version: string;
}

interface BehavioralMetrics {
  time_spent: number;
  keystrokes: number;
  backspaces: number;
  focus_count: number;
}
```

**Rule Override Engine**: Loaded from config at startup. Each rule is a predicate over `{tenantId, journey, prediction}` that can override `action` and `message`. Rules are evaluated in priority order; first match wins.

```typescript
interface RuleOverride {
  tenantId: string;
  journey: string;
  condition: (prediction: Prediction) => boolean;
  override: Partial<Pick<DecisionResponse, 'action' | 'message'>>;
}
```

---

### AI_Service (Python / FastAPI)

**Responsibilities**: Model loading at startup, prediction serving, journey-based model routing, structured logging.

```
/ai-service
  /app
    main.py            # FastAPI app, lifespan startup/shutdown
    config.py          # Env var loading (pydantic-settings)
    /routers
      predict.py       # POST /predict handler
      health.py        # GET /health handler
    /models
      loader.py        # Model artifact loading + registry
      predictor.py     # Feature extraction + inference
    /schemas
      request.py       # Pydantic PredictRequest schema
      response.py      # Pydantic PredictResponse schema
    logger.py          # structlog JSON logger
```

**Key interfaces**:

```python
# POST /predict request
class PredictRequest(BaseModel):
    tenantId: str
    journey: str
    context: BehavioralMetrics

class BehavioralMetrics(BaseModel):
    time_spent: float
    keystrokes: int
    backspaces: int
    focus_count: int

# POST /predict response
class PredictResponse(BaseModel):
    score: float
    confidence: float
    action: str
    model_version: str
```

**Model Registry**: A dict keyed by `(tenantId, journey)` → model artifact. Falls back to a default model when no tenant-specific artifact exists. Loaded at startup via `lifespan` context manager.

```python
ModelKey = Tuple[str, str]  # (tenantId, journey)
model_registry: Dict[ModelKey, Any] = {}
```

---

### Training Pipeline (Python script)

```
/training
  train.py             # Entry point: accepts --journey CLI arg
  /pipeline
    fetch.py           # MongoDB event fetcher
    features.py        # Feature engineering (BehavioralMetrics extraction)
    trainer.py         # Model training (scikit-learn)
    exporter.py        # Artifact serialization (joblib)
  /config
    settings.py        # Env var loading
```

**Extensibility**: `trainer.py` accepts a `model_type` parameter. New model types register a factory function — no changes to `train.py` or `fetch.py` required.

---

### JavaScript SDK

```
/sdk
  /src
    index.ts           # Public API: createClient()
    client.ts          # SidecarClient class
    types.ts           # Shared TypeScript types
    http.ts            # Fetch wrapper with error surfacing
  package.json
  tsconfig.json
```

**Public API**:

```typescript
interface SidecarConfig {
  baseUrl: string;
  tenantId: string;
}

interface SidecarClient {
  trackEvent(payload: Omit<EventPayload, 'tenantId'>): Promise<EventResponse>;
  getDecision(payload: Omit<DecisionRequest, 'tenantId'>): Promise<DecisionResponse>;
}

function createClient(config: SidecarConfig): SidecarClient;
```

The SDK automatically injects `tenantId` from config into every request. Non-2xx responses throw a `SidecarError` containing `status` and `body`.

---

### Health Checks

Both Gateway and AI_Service expose `GET /health`:

```json
{ "status": "ok", "service": "gateway", "timestamp": "2024-01-01T00:00:00Z" }
```

The Gateway health check also verifies MongoDB connectivity and returns `503` if the DB is unreachable.

---

## Data Models

### MongoDB Collections

#### `events` collection

```json
{
  "_id": "ObjectId",
  "eventId": "uuid-v4",
  "requestId": "uuid-v4",
  "tenantId": "string",
  "journey": "string",
  "sessionId": "string",
  "eventType": "string",
  "payload": "object",
  "timestamp": "ISODate"
}
```

Indexes:
- `{ tenantId: 1, journey: 1, timestamp: -1 }` — primary query pattern for training pipeline
- `{ tenantId: 1, sessionId: 1 }` — session-scoped lookups
- `{ requestId: 1 }` — unique, for tracing

#### `decisions` collection

```json
{
  "_id": "ObjectId",
  "requestId": "uuid-v4",
  "tenantId": "string",
  "journey": "string",
  "sessionId": "string",
  "timestamp": "ISODate",
  "request": {
    "context": {
      "time_spent": "number",
      "keystrokes": "number",
      "backspaces": "number",
      "focus_count": "number"
    }
  },
  "response": {
    "action": "string",
    "message": "string",
    "confidence": "number",
    "model_version": "string"
  }
}
```

Indexes:
- `{ tenantId: 1, journey: 1, timestamp: -1 }` — analytics and audit queries
- `{ requestId: 1 }` — unique, for tracing

> No PII fields are stored in either collection. `payload` in events is an opaque object — consumers are responsible for not including PII. The platform does not validate payload content for PII, but the SDK strips known PII fields before transmission.

### Environment Configuration Schema

```
# Gateway
PORT=3000
MONGODB_URI=mongodb://mongodb:27017/ai-platform
AI_SERVICE_URL=http://ai-service:8000
LOG_LEVEL=info
NODE_ENV=development

# AI_Service
PORT=8000
MODEL_PATH=/models
LOG_LEVEL=info

# Shared
TENANT_AUTH_SECRET=<secret>
```

Per-environment files live under `/configs/{env}.env` (local, dev, qa, production).

### Docker Compose Service Graph

```yaml
services:
  gateway:
    build: ./gateway
    ports: ["3000:3000"]
    environment: [env vars from configs/]
    depends_on: [mongodb, ai-service]

  ai-service:
    build: ./ai-service
    environment: [env vars from configs/]
    depends_on: [mongodb]

  mongodb:
    image: mongo:7
    volumes:
      - mongo-data:/data/db

volumes:
  mongo-data:
```


---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Event Ingestion Round-Trip

*For any* valid event payload (containing all required fields: `tenantId`, `journey`, `sessionId`, `eventType`, `payload`), posting it to `POST /events` should result in: an HTTP 202 response containing a non-empty `eventId` and `requestId`, and the event document being retrievable from the `events` collection with all original fields intact plus `timestamp`.

**Validates: Requirements 1.2, 1.3, 1.7, 4.4**

---

### Property 2: Invalid Payload Rejection with Error Details

*For any* request payload to `POST /events` or `POST /decision` that is missing one or more required fields, the Gateway should return HTTP 400 before performing any DB write or AI_Service call, and the response body should contain a non-empty `errors` array identifying the missing fields.

**Validates: Requirements 1.4, 2.5, 3.3, 3.4**

---

### Property 3: Request ID Uniqueness

*For any* two distinct inbound requests to the Gateway, the `requestId` values attached to those requests should be different (no two requests share a `requestId`).

**Validates: Requirements 1.6**

---

### Property 4: Decision Response Shape Completeness

*For any* valid decision request, the HTTP 200 response from the Gateway should contain all four required fields: `action` (string), `message` (string), `confidence` (number), and `model_version` (string).

**Validates: Requirements 2.4**

---

### Property 5: Rule Override Application

*For any* prediction response from the AI_Service where a configured Rule_Override matches the `tenantId` and `journey`, the Gateway's outbound decision response should reflect the overridden `action` and/or `message` rather than the raw model output.

**Validates: Requirements 2.3**

---

### Property 6: Decision Persistence Round-Trip

*For any* valid decision request that completes successfully, the decision document should be retrievable from the `decisions` collection containing the original `tenantId`, `journey`, `context`, and the full response fields (`action`, `message`, `confidence`, `model_version`).

**Validates: Requirements 2.7, 4.5**

---

### Property 7: Structured Log Entry Field Completeness

*For any* inbound request to the Gateway, the emitted JSON log entry should contain all required fields: `requestId`, `method`, `path`, `tenantId`, `journey`, `statusCode`, and `latencyMs`. For decision requests specifically, the log entry should additionally contain `action`, `confidence`, and `model_version`.

**Validates: Requirements 2.8, 8.1, 8.2**

---

### Property 8: Confidence Score Invariant

*For any* prediction response returned by the AI_Service or surfaced in a Gateway decision response, the `confidence` value should satisfy `0.0 ≤ confidence ≤ 1.0`.

**Validates: Requirements 4.3**

---

### Property 9: No PII in Stored Decision Records

*For any* decision request processed by the Gateway, the persisted decision document in the `decisions` collection should not contain any known PII field names (e.g., `email`, `name`, `phone`, `address`, `ssn`, `dob`).

**Validates: Requirements 4.6**

---

### Property 10: AI_Service Prediction Response Shape

*For any* valid `POST /predict` request containing all four BehavioralMetrics fields, the AI_Service should return a response containing `score` (float), `confidence` (float), `action` (string), and `model_version` (string) with correct types.

**Validates: Requirements 5.3**

---

### Property 11: AI_Service Missing Fields → 422

*For any* `POST /predict` request missing one or more of the required BehavioralMetrics fields (`time_spent`, `keystrokes`, `backspaces`, `focus_count`), the AI_Service should return HTTP 422 with a structured error body.

**Validates: Requirements 5.5**

---

### Property 12: Journey-Based Model Routing

*For any* prediction request where a model artifact is registered for the given `(tenantId, journey)` pair, the AI_Service should use that specific model and the returned `model_version` should reflect the journey-specific artifact rather than the default model.

**Validates: Requirements 5.6, 10.3**

---

### Property 13: Training Pipeline Journey Scoping

*For any* invocation of the Training_Pipeline with a `journey` parameter, all event records fetched from the `events` collection should have a `journey` field equal to the specified parameter (no cross-journey contamination).

**Validates: Requirements 6.1, 6.4**

---

### Property 14: Feature Engineering Completeness

*For any* set of raw event records passed to the feature engineering step, the output feature vector should contain all four BehavioralMetrics fields (`time_spent`, `keystrokes`, `backspaces`, `focus_count`) as numeric values.

**Validates: Requirements 6.2**

---

### Property 15: SDK trackEvent Round-Trip

*For any* valid event payload passed to `trackEvent()`, the SDK should issue a `POST /events` request to the configured `baseUrl` with the payload augmented by the configured `tenantId`, and return the `EventResponse` containing `eventId` and `requestId`.

**Validates: Requirements 7.1**

---

### Property 16: SDK getDecision Round-Trip

*For any* valid decision payload passed to `getDecision()`, the SDK should issue a `POST /decision` request to the configured `baseUrl` with the payload augmented by the configured `tenantId`, and return the full `DecisionResponse`.

**Validates: Requirements 7.2**

---

### Property 17: SDK tenantId Injection

*For any* SDK instance configured with a `tenantId`, every outgoing request (both `trackEvent` and `getDecision`) should include that `tenantId` in the request body, regardless of whether the caller's payload includes it.

**Validates: Requirements 7.3**

---

### Property 18: SDK Error Surfacing

*For any* Gateway response with a non-2xx HTTP status code, the SDK should reject the returned promise with a `SidecarError` containing the HTTP `status` code and the response `body`, rather than silently swallowing the error.

**Validates: Requirements 7.4**

---

### Property 19: PII Masking in Logs

*For any* request containing known sensitive field names (e.g., `email`, `name`, `phone`, `ssn`), the emitted log entries from both Gateway and AI_Service should not contain the raw values of those fields — they should be masked or omitted entirely.

**Validates: Requirements 7.5, 8.4**

---

### Property 20: Tenant Isolation in Queries

*For any* two tenants A and B with separate event or decision records, a query scoped to tenant A should never return records belonging to tenant B, and vice versa.

**Validates: Requirements 10.2**

---

### Property 21: tenantId Authentication Validation

*For any* request where the `tenantId` in the payload does not match the authenticated tenant context (e.g., JWT claim or API key scope), the Gateway should reject the request before processing, returning an appropriate error response.

**Validates: Requirements 10.4**

---

## Error Handling

### Gateway Error Taxonomy

| Scenario | HTTP Status | Response Body |
|---|---|---|
| Missing required field(s) | 400 | `{ "errors": [{ "field": "...", "message": "..." }] }` |
| tenantId auth mismatch | 401 | `{ "error": "Unauthorized", "requestId": "..." }` |
| MongoDB unavailable | 503 | `{ "error": "Service unavailable", "requestId": "..." }` |
| AI_Service unavailable | 503 | `{ "error": "AI service unavailable", "requestId": "..." }` |
| Unexpected internal error | 500 | `{ "error": "Internal server error", "requestId": "..." }` |

All error responses include `requestId` for traceability.

### AI_Service Error Taxonomy

| Scenario | HTTP Status | Response Body |
|---|---|---|
| Missing required field(s) | 422 | FastAPI default validation error body |
| Model not loaded | 503 | `{ "detail": "Model not available" }` |
| Unexpected internal error | 500 | `{ "detail": "Internal server error" }` |

### Gateway Resilience Patterns

- **MongoDB connection**: Retry with exponential backoff on startup (max 5 attempts). After startup, fail fast on individual requests with 503.
- **AI_Service calls**: Single attempt with configurable timeout (default 5s). On timeout or connection error, return 503 immediately — no retry on the hot path to preserve latency SLA.
- **Validation errors**: Fail fast before any I/O. AJV collects all errors in a single pass.

### Startup Validation

Both Gateway and AI_Service validate required environment variables at process start. Missing variables cause an immediate `process.exit(1)` (Node.js) or `sys.exit(1)` (Python) with a descriptive log message listing the missing variable names.

---

## Testing Strategy

### Dual Testing Approach

The platform uses both unit/integration tests and property-based tests. They are complementary:
- **Unit/integration tests** verify specific examples, error conditions, and integration points
- **Property-based tests** verify universal correctness across randomly generated inputs

### Property-Based Testing Libraries

| Service | Library |
|---|---|
| Gateway (Node.js) | `fast-check` |
| AI_Service (Python) | `hypothesis` |
| Training Pipeline (Python) | `hypothesis` |
| SDK (TypeScript) | `fast-check` |

Each property-based test runs a minimum of **100 iterations**.

Each test is tagged with a comment in the format:
```
// Feature: ai-decisioning-sidecar-platform, Property N: <property_text>
```

### Property Test Mapping

Each correctness property maps to exactly one property-based test:

| Property | Test Location | Library |
|---|---|---|
| P1: Event ingestion round-trip | `gateway/tests/properties/events.property.test.js` | fast-check |
| P2: Invalid payload → 400 with errors | `gateway/tests/properties/validation.property.test.js` | fast-check |
| P3: requestId uniqueness | `gateway/tests/properties/requestId.property.test.js` | fast-check |
| P4: Decision response shape | `gateway/tests/properties/decision.property.test.js` | fast-check |
| P5: Rule override application | `gateway/tests/properties/overrides.property.test.js` | fast-check |
| P6: Decision persistence round-trip | `gateway/tests/properties/decisionPersist.property.test.js` | fast-check |
| P7: Log entry field completeness | `gateway/tests/properties/logging.property.test.js` | fast-check |
| P8: Confidence score invariant | `ai-service/tests/properties/test_confidence.py` | hypothesis |
| P9: No PII in stored records | `gateway/tests/properties/pii.property.test.js` | fast-check |
| P10: AI_Service response shape | `ai-service/tests/properties/test_predict_shape.py` | hypothesis |
| P11: AI_Service missing fields → 422 | `ai-service/tests/properties/test_validation.py` | hypothesis |
| P12: Journey-based model routing | `ai-service/tests/properties/test_routing.py` | hypothesis |
| P13: Training pipeline journey scoping | `training/tests/properties/test_fetch_scope.py` | hypothesis |
| P14: Feature engineering completeness | `training/tests/properties/test_features.py` | hypothesis |
| P15: SDK trackEvent round-trip | `sdk/tests/properties/trackEvent.property.test.ts` | fast-check |
| P16: SDK getDecision round-trip | `sdk/tests/properties/getDecision.property.test.ts` | fast-check |
| P17: SDK tenantId injection | `sdk/tests/properties/tenantId.property.test.ts` | fast-check |
| P18: SDK error surfacing | `sdk/tests/properties/errors.property.test.ts` | fast-check |
| P19: PII masking in logs | `gateway/tests/properties/piiLogs.property.test.js` | fast-check |
| P20: Tenant isolation in queries | `gateway/tests/properties/tenantIsolation.property.test.js` | fast-check |
| P21: tenantId auth validation | `gateway/tests/properties/authValidation.property.test.js` | fast-check |

### Unit / Integration Test Coverage

Unit tests focus on:
- Specific examples demonstrating correct behavior (e.g., a known event payload produces the expected stored document)
- Error conditions (DB unavailable → 503, AI_Service timeout → 503, missing model → 503)
- Integration points between Gateway and MongoDB, Gateway and AI_Service
- Startup behavior: missing env vars cause non-zero exit
- Health check endpoints return 200 when services are operational
- Production log level suppresses debug output
- Training pipeline saves artifact to correct path
- Training pipeline logs required metrics to stdout

### Test Infrastructure

- **Gateway**: Jest + Supertest for HTTP integration tests; `mongodb-memory-server` for in-process MongoDB
- **AI_Service**: pytest + httpx for async endpoint tests; model fixtures for startup tests
- **Training Pipeline**: pytest with fixture MongoDB data
- **SDK**: Jest + `msw` (Mock Service Worker) for HTTP mocking
- **CI**: All tests run on every PR; property tests run with seed pinning for reproducibility
