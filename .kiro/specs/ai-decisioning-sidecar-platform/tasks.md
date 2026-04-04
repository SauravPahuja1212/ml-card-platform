# Implementation Plan: AI Decisioning Sidecar Platform

## Overview

Incremental implementation across four phases: Phase 1 establishes the Gateway, MongoDB, and working end-to-end flow; Phase 2 integrates the ML model in AI_Service; Phase 3 adds the training pipeline; Phase 4 delivers the JavaScript/TypeScript SDK. Each phase is independently deployable and tested before the next begins.

## Tasks

---

### Phase 1: API Gateway + Event Storage + End-to-End Flow

- [x] 1. Scaffold project structure and Docker Compose
  - Create top-level `/ai-platform` directory with subdirectories: `gateway/`, `ai-service/`, `training/`, `models/`, `sdk/`, `configs/`
  - Write `docker-compose.yml` defining `gateway`, `ai-service`, and `mongodb` services with internal networking, named volume `mongo-data`, and port `3000` exposed for gateway
  - Create per-environment config files: `configs/local.env`, `configs/dev.env`, `configs/qa.env`, `configs/production.env` with all required env vars (`PORT`, `MONGODB_URI`, `AI_SERVICE_URL`, `LOG_LEVEL`, `NODE_ENV`, `TENANT_AUTH_SECRET`)
  - Add placeholder `Dockerfile` for both `gateway/` and `ai-service/` (multi-stage builds)
  - _Requirements: 9.3, 9.6, 11.1, 11.2, 11.3, 11.4, 11.5_

- [x] 2. Implement Gateway core: server, config, and middleware
  - [x] 2.1 Create `gateway/src/config.js` — load and validate all required env vars (`PORT`, `MONGODB_URI`, `AI_SERVICE_URL`, `LOG_LEVEL`, `NODE_ENV`); call `process.exit(1)` with descriptive message on any missing var
    - _Requirements: 9.1, 9.4_
  - [x] 2.2 Create `gateway/src/middleware/logger.js` — configure Pino JSON logger; set log level from `LOG_LEVEL` env var; enforce `warn` level minimum in production
    - _Requirements: 8.1, 8.5_
  - [x] 2.3 Create `gateway/src/middleware/requestId.js` — generate UUID v4 and attach to every inbound request as `req.requestId` before any handler runs
    - _Requirements: 1.6_
  - [x] 2.4 Create `gateway/src/server.js` — instantiate Fastify, register Pino logger plugin, register `requestId` middleware, register route plugins, connect to MongoDB, start listening on configured port
    - _Requirements: 9.1_
  - [x]* 2.5 Write unit tests for config startup validation
    - Test that missing each required env var causes `process.exit(1)` with a message naming the missing variable
    - _Requirements: 9.4_
  - [x]* 2.6 Write property test for requestId uniqueness
    - **Property 3: Request ID Uniqueness**
    - **Validates: Requirements 1.6**
    - File: `gateway/tests/properties/requestId.property.test.js`

- [x] 3. Implement MongoDB connection module
  - Create `gateway/src/db/mongo.js` — establish MongoClient connection with exponential backoff retry (max 5 attempts) on startup; export `getDb()` helper; log connection errors with `requestId` context
  - _Requirements: 1.5, 9.1_

- [x] 4. Implement Event schema validator and `POST /events` route
  - [x] 4.1 Create `gateway/src/validators/eventSchema.js` — define AJV JSON Schema requiring `tenantId` (string), `journey` (string), `sessionId` (string), `eventType` (string), `payload` (object); compile and export validator
    - _Requirements: 3.1, 4.1_
  - [x] 4.2 Create `gateway/src/services/eventService.js` — insert event document into `events` collection with fields: `eventId` (uuid-v4), `requestId`, `tenantId`, `journey`, `sessionId`, `eventType`, `payload`, `timestamp`; create compound indexes `{ tenantId, journey, timestamp }`, `{ tenantId, sessionId }`, `{ requestId }` (unique) on first use
    - _Requirements: 1.2, 1.7, 4.4, 10.1_
  - [x] 4.3 Create `gateway/src/routes/events.js` — `POST /events` handler: attach `requestId`, validate schema (return 400 with `errors[]` on failure), call `eventService`, return 202 `{ eventId, requestId }`; return 503 on DB failure; emit structured log entry
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 3.3, 3.4, 8.1_
  - [ ]* 4.4 Write unit tests for `POST /events`
    - Test valid payload → 202 with `eventId` and `requestId`
    - Test each missing required field → 400 with that field named in `errors[]`
    - Test DB unavailable → 503 with `requestId`
    - _Requirements: 1.2, 1.3, 1.4, 1.5_
  - [ ]* 4.5 Write property test for event ingestion round-trip
    - **Property 1: Event Ingestion Round-Trip**
    - **Validates: Requirements 1.2, 1.3, 1.7, 4.4**
    - File: `gateway/tests/properties/events.property.test.js`
  - [ ]* 4.6 Write property test for invalid payload rejection
    - **Property 2: Invalid Payload Rejection with Error Details**
    - **Validates: Requirements 1.4, 2.5, 3.3, 3.4**
    - File: `gateway/tests/properties/validation.property.test.js`

- [x] 5. Implement Decision schema validator, AI client stub, override engine, and `POST /decision` route
  - [x] 5.1 Create `gateway/src/validators/decisionSchema.js` — AJV JSON Schema requiring `tenantId` (string), `journey` (string), `context` (object with `time_spent`, `keystrokes`, `backspaces`, `focus_count` as numbers)
    - _Requirements: 3.2, 4.2_
  - [x] 5.2 Create `gateway/src/services/aiClient.js` — HTTP POST to `AI_SERVICE_URL/predict` with configurable 5s timeout; on timeout or connection error return structured error; log `requestId` and `latencyMs`
    - _Requirements: 2.2, 2.6, 8.8_
  - [x] 5.3 Create `gateway/src/rules/overrideEngine.js` — load rule definitions from config at startup; evaluate rules in priority order against `{ tenantId, journey, prediction }`; return first-match override merged into response; return unmodified prediction if no rule matches
    - _Requirements: 2.3_
  - [x] 5.4 Create `gateway/src/services/decisionService.js` — insert decision document into `decisions` collection with fields: `requestId`, `tenantId`, `journey`, `sessionId`, `timestamp`, `request.context`, `response`; create compound indexes `{ tenantId, journey, timestamp }` and `{ requestId }` (unique)
    - _Requirements: 2.7, 4.5, 10.1_
  - [x] 5.5 Create `gateway/src/routes/decision.js` — `POST /decision` handler: attach `requestId`, start timer, validate schema (400 on failure), call `aiClient`, apply `overrideEngine`, persist via `decisionService`, emit structured log with `requestId`, `latencyMs`, `action`, `confidence`, `model_version`; return 200 `{ action, message, confidence, model_version }`; return 503 on AI_Service failure
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 8.1, 8.2_
  - [x]* 5.6 Write unit tests for `POST /decision`
    - Test valid request → 200 with all four response fields
    - Test missing required field → 400
    - Test AI_Service unavailable → 503
    - Test rule override is applied when condition matches
    - _Requirements: 2.4, 2.5, 2.6, 2.3_
  - [ ]* 5.7 Write property test for decision response shape completeness
    - **Property 4: Decision Response Shape Completeness**
    - **Validates: Requirements 2.4**
    - File: `gateway/tests/properties/decision.property.test.js`
  - [ ]* 5.8 Write property test for rule override application
    - **Property 5: Rule Override Application**
    - **Validates: Requirements 2.3**
    - File: `gateway/tests/properties/overrides.property.test.js`
  - [ ]* 5.9 Write property test for decision persistence round-trip
    - **Property 6: Decision Persistence Round-Trip**
    - **Validates: Requirements 2.7, 4.5**
    - File: `gateway/tests/properties/decisionPersist.property.test.js`

- [x] 6. Implement Gateway health check and structured logging completeness
  - [x] 6.1 Create `gateway/src/routes/health.js` — `GET /health` handler: verify MongoDB connectivity; return 200 `{ status: "ok", service: "gateway", timestamp }` when healthy; return 503 when DB unreachable
    - _Requirements: 11.6_
  - [x] 6.2 Ensure all route handlers emit structured JSON log entries with `requestId`, `method`, `path`, `tenantId`, `journey`, `statusCode`, `latencyMs`; decision route additionally logs `action`, `confidence`, `model_version`
    - _Requirements: 8.1, 8.2, 8.4_
  - [ ]* 6.3 Write property test for structured log entry field completeness
    - **Property 7: Structured Log Entry Field Completeness**
    - **Validates: Requirements 2.8, 8.1, 8.2**
    - File: `gateway/tests/properties/logging.property.test.js`
  - [ ]* 6.4 Write property test for PII masking in logs
    - **Property 19: PII Masking in Logs**
    - **Validates: Requirements 7.5, 8.4**
    - File: `gateway/tests/properties/piiLogs.property.test.js`

- [x] 7. Implement tenant isolation and authentication validation in Gateway
  - [x] 7.1 Add `tenantId` scoping to all `eventService` and `decisionService` queries — every read/write operation must include `tenantId` as a filter field
    - _Requirements: 10.2_
  - [x] 7.2 Add `tenantId` authentication check middleware — validate that `tenantId` in request body matches the authenticated tenant context (JWT claim or API key scope); return 401 `{ error: "Unauthorized", requestId }` on mismatch
    - _Requirements: 10.4_
  - [ ]* 7.3 Write property test for tenant isolation in queries
    - **Property 20: Tenant Isolation in Queries**
    - **Validates: Requirements 10.2**
    - File: `gateway/tests/properties/tenantIsolation.property.test.js`
  - [ ]* 7.4 Write property test for tenantId authentication validation
    - **Property 21: tenantId Auth Validation**
    - **Validates: Requirements 10.4**
    - File: `gateway/tests/properties/authValidation.property.test.js`
  - [ ]* 7.5 Write property test for no PII in stored decision records
    - **Property 9: No PII in Stored Decision Records**
    - **Validates: Requirements 4.6**
    - File: `gateway/tests/properties/pii.property.test.js`

- [x] 8. Phase 1 Checkpoint — Ensure all Gateway tests pass
  - Ensure all tests pass, ask the user if questions arise.

---

### Phase 2: AI_Service ML Model Integration

- [x] 9. Scaffold AI_Service and implement config + startup
  - [x] 9.1 Create `ai-service/app/config.py` — use `pydantic-settings` to load `PORT`, `MODEL_PATH`, `LOG_LEVEL`; call `sys.exit(1)` with descriptive message on missing required var
    - _Requirements: 9.2, 9.5_
  - [x] 9.2 Create `ai-service/app/logger.py` — configure `structlog` JSON logger; bind `requestId`, `journey` to log context per request
    - _Requirements: 8.3_
  - [x] 9.3 Create `ai-service/app/schemas/request.py` and `response.py` — define `BehavioralMetrics`, `PredictRequest`, and `PredictResponse` Pydantic models
    - _Requirements: 5.1, 5.3, 4.2, 4.3_
  - [ ]* 9.4 Write unit tests for AI_Service config startup validation
    - Test that missing each required env var causes `sys.exit(1)` with a message naming the missing variable
    - _Requirements: 9.5_

- [x] 10. Implement model loader, registry, and predictor
  - [x] 10.1 Create `ai-service/app/models/loader.py` — load model artifacts from `MODEL_PATH` at startup using `joblib`; populate `model_registry: Dict[Tuple[str,str], Any]` keyed by `(tenantId, journey)`; log startup error and mark service unavailable if no default model found
    - _Requirements: 5.2, 5.4, 5.6, 10.3_
  - [x] 10.2 Create `ai-service/app/models/predictor.py` — extract `[time_spent, keystrokes, backspaces, focus_count]` feature vector from `BehavioralMetrics`; look up model from registry by `(tenantId, journey)` with fallback to default; run `model.predict_proba()` to produce `score` and `confidence`; map score to `action` string; return `PredictResponse`
    - _Requirements: 5.3, 5.6, 10.3_
  - [x] 10.3 Create `ai-service/app/main.py` — FastAPI app with `lifespan` context manager that calls `loader.load_models()` on startup; register routers
    - _Requirements: 5.2, 5.4_
  - [ ]* 10.4 Write unit tests for model loader
    - Test model loads successfully from valid path
    - Test missing model artifact → service returns 503 on predict
    - _Requirements: 5.2, 5.4_

- [x] 11. Implement AI_Service predict and health routes
  - [x] 11.1 Create `ai-service/app/routers/predict.py` — `POST /predict` handler: validate `PredictRequest` (FastAPI returns 422 on missing fields automatically); check model loaded (503 if not); call `predictor.predict()`; emit structured log with `requestId`, `journey`, `score`, `confidence`, `latencyMs`; return `PredictResponse`
    - _Requirements: 5.1, 5.3, 5.4, 5.5, 8.3_
  - [x] 11.2 Create `ai-service/app/routers/health.py` — `GET /health` handler returning 200 `{ status: "ok", service: "ai-service", timestamp }`
    - _Requirements: 11.6_
  - [ ]* 11.3 Write unit tests for `POST /predict`
    - Test valid request → 200 with `score`, `confidence`, `action`, `model_version`
    - Test missing field → 422
    - Test model not loaded → 503
    - _Requirements: 5.3, 5.4, 5.5_
  - [ ]* 11.4 Write property test for AI_Service prediction response shape
    - **Property 10: AI_Service Prediction Response Shape**
    - **Validates: Requirements 5.3**
    - File: `ai-service/tests/properties/test_predict_shape.py`
  - [ ]* 11.5 Write property test for AI_Service missing fields → 422
    - **Property 11: AI_Service Missing Fields → 422**
    - **Validates: Requirements 5.5**
    - File: `ai-service/tests/properties/test_validation.py`
  - [ ]* 11.6 Write property test for confidence score invariant
    - **Property 8: Confidence Score Invariant**
    - **Validates: Requirements 4.3**
    - File: `ai-service/tests/properties/test_confidence.py`
  - [ ]* 11.7 Write property test for journey-based model routing
    - **Property 12: Journey-Based Model Routing**
    - **Validates: Requirements 5.6, 10.3**
    - File: `ai-service/tests/properties/test_routing.py`

- [x] 12. Phase 2 Checkpoint — Ensure all AI_Service tests pass and Gateway→AI_Service integration works end-to-end
  - Ensure all tests pass, ask the user if questions arise.

---

### Phase 3: Training Pipeline

- [x] 13. Scaffold Training Pipeline and implement config
  - Create `training/pipeline/` directory with empty `__init__.py` files
  - Create `training/config/settings.py` — load `MONGODB_URI`, `MODEL_PATH` from env vars using `pydantic-settings`
  - _Requirements: 9.2_

- [x] 14. Implement pipeline modules: fetch, features, trainer, exporter
  - [x] 14.1 Create `training/pipeline/fetch.py` — connect to MongoDB; query `events` collection filtered by `journey` parameter; return list of raw event documents; ensure query always scopes by `journey` (no cross-journey leakage)
    - _Requirements: 6.1, 6.4_
  - [x] 14.2 Create `training/pipeline/features.py` — accept list of raw event documents; extract and aggregate `time_spent`, `keystrokes`, `backspaces`, `focus_count` per session into a numeric feature matrix; return `(X, y)` tuple
    - _Requirements: 6.2_
  - [x] 14.3 Create `training/pipeline/trainer.py` — accept `model_type` parameter (default `logistic_regression`); register model factory functions in a dict keyed by `model_type`; train scikit-learn `LogisticRegression` (or registered type) on `(X, y)`; return fitted model and metrics dict (`accuracy`, `sample_count`, `feature_importances`)
    - _Requirements: 6.5, 6.6_
  - [x] 14.4 Create `training/pipeline/exporter.py` — serialize fitted model to `/models/model_v1.pkl` using `joblib.dump()`; log artifact path on success
    - _Requirements: 6.3_
  - [ ]* 14.5 Write property test for training pipeline journey scoping
    - **Property 13: Training Pipeline Journey Scoping**
    - **Validates: Requirements 6.1, 6.4**
    - File: `training/tests/properties/test_fetch_scope.py`
  - [ ]* 14.6 Write property test for feature engineering completeness
    - **Property 14: Feature Engineering Completeness**
    - **Validates: Requirements 6.2**
    - File: `training/tests/properties/test_features.py`

- [x] 15. Implement `train.py` CLI entry point
  - Create `training/train.py` — parse `--journey` CLI argument; orchestrate `fetch → features → trainer → exporter` pipeline; print training metrics (`accuracy`, `sample_count`, `feature_importances`) to stdout on completion; exit non-zero on any pipeline error
  - _Requirements: 6.1, 6.3, 6.4, 6.5_
  - [ ]* 15.1 Write unit tests for training pipeline
    - Test `--journey` arg scopes fetch correctly
    - Test artifact saved to `/models/model_v1.pkl`
    - Test metrics logged to stdout
    - _Requirements: 6.3, 6.4, 6.5_

- [x] 16. Phase 3 Checkpoint — Ensure all training pipeline tests pass
  - Ensure all tests pass, ask the user if questions arise.

---

### Phase 4: JavaScript / TypeScript SDK

- [x] 17. Scaffold SDK package
  - Create `sdk/package.json` with `name`, `version`, `main`, `types`, dependencies (`typescript`, `msw`, `fast-check` as devDependencies)
  - Create `sdk/tsconfig.json` targeting ES2020, `strict: true`, output to `dist/`
  - Create empty `sdk/src/types.ts`, `sdk/src/http.ts`, `sdk/src/client.ts`, `sdk/src/index.ts`
  - _Requirements: 7.1, 7.2, 7.3_

- [x] 18. Implement SDK types, HTTP wrapper, and client
  - [x] 18.1 Create `sdk/src/types.ts` — define `SidecarConfig`, `EventPayload`, `EventResponse`, `DecisionRequest`, `DecisionResponse`, `BehavioralMetrics`, and `SidecarError` (extends `Error` with `status: number` and `body: unknown`)
    - _Requirements: 7.3, 7.4_
  - [x] 18.2 Create `sdk/src/http.ts` — `fetchJson<T>(url, options)` wrapper around `fetch`; on non-2xx response throw `SidecarError` with `status` and parsed `body`
    - _Requirements: 7.4_
  - [x] 18.3 Create `sdk/src/client.ts` — `SidecarClient` class: constructor accepts `SidecarConfig`; `trackEvent()` injects `tenantId` from config and POSTs to `{baseUrl}/events`; `getDecision()` injects `tenantId` and POSTs to `{baseUrl}/decision`; neither method logs or exposes PII fields
    - _Requirements: 7.1, 7.2, 7.3, 7.5_
  - [x] 18.4 Create `sdk/src/index.ts` — export `createClient(config: SidecarConfig): SidecarClient` factory function and re-export all public types
    - _Requirements: 7.1, 7.2, 7.3_
  - [x]* 18.5 Write unit tests for SDK client
    - Test `trackEvent` sends correct payload with injected `tenantId`
    - Test `getDecision` returns `DecisionResponse` on 200
    - Test non-2xx response throws `SidecarError` with `status` and `body`
    - _Requirements: 7.1, 7.2, 7.4_
  - [ ]* 18.6 Write property test for SDK trackEvent round-trip
    - **Property 15: SDK trackEvent Round-Trip**
    - **Validates: Requirements 7.1**
    - File: `sdk/tests/properties/trackEvent.property.test.ts`
  - [ ]* 18.7 Write property test for SDK getDecision round-trip
    - **Property 16: SDK getDecision Round-Trip**
    - **Validates: Requirements 7.2**
    - File: `sdk/tests/properties/getDecision.property.test.ts`
  - [ ]* 18.8 Write property test for SDK tenantId injection
    - **Property 17: SDK tenantId Injection**
    - **Validates: Requirements 7.3**
    - File: `sdk/tests/properties/tenantId.property.test.ts`
  - [ ]* 18.9 Write property test for SDK error surfacing
    - **Property 18: SDK Error Surfacing**
    - **Validates: Requirements 7.4**
    - File: `sdk/tests/properties/errors.property.test.ts`

- [x] 19. Final Checkpoint — Ensure all tests pass across all services
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests run a minimum of 100 iterations each and are tagged with `// Feature: ai-decisioning-sidecar-platform, Property N: <property_text>`
- All 21 correctness properties from the design document are covered by property-based test sub-tasks
- Checkpoints at the end of each phase ensure incremental validation before proceeding
