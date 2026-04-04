# Requirements Document

## Introduction

The AI Decisioning Sidecar Platform is a production-grade, extensible system that runs as a standalone service decoupled from any frontend journey or existing backend systems. It accepts behavioral events from any frontend (React, mobile, web), provides real-time AI-driven decisions via APIs, stores data for future ML training, and supports multiple ML models. The platform is designed to scale from a local POC to multi-tenant enterprise use across dev, QA, and production environments.

The initial implementation covers Phase 1 (API Gateway + Event Storage + working end-to-end flow), with the architecture structured to support Phases 2–4 (ML model integration, training pipeline, SDK).

## Glossary

- **Platform**: The AI Decisioning Sidecar Platform as a whole
- **Gateway**: The Node.js API Gateway / Orchestrator service
- **AI_Service**: The Python FastAPI service that serves ML models
- **Event_Store**: The MongoDB instance storing raw events and decision logs
- **Training_Pipeline**: The Python script that fetches data, engineers features, and trains ML models
- **SDK**: The minimal JavaScript client library exposing `trackEvent()` and `getDecision()`
- **Tenant**: An organization or application consuming the Platform, identified by `tenantId`
- **Journey**: A named user flow or product context (e.g., `smart-form`, `checkout`) used for model routing
- **Session**: A single user interaction session identified by `sessionId`
- **Event**: A behavioral signal emitted by a frontend client (e.g., keystrokes, focus changes)
- **Decision**: The AI-generated response containing an action, message, confidence score, and model version
- **Model**: A trained ML artifact loaded by the AI_Service to produce predictions
- **Rule_Override**: A deterministic business rule applied by the Gateway after receiving a model prediction
- **Request_ID**: A unique identifier attached to every inbound request for tracing and logging
- **Behavioral_Metrics**: Quantitative signals derived from user interaction: `time_spent`, `keystrokes`, `backspaces`, `focus_count`

---

## Requirements

### Requirement 1: Event Ingestion API

**User Story:** As a frontend developer, I want to POST behavioral events to the Platform, so that user interaction data is captured for AI decisioning and future model training.

#### Acceptance Criteria

1. THE Gateway SHALL expose a `POST /events` endpoint that accepts an event payload.
2. WHEN a valid event payload is received, THE Gateway SHALL validate the schema and persist the event to the Event_Store `events` collection.
3. WHEN a valid event is persisted, THE Gateway SHALL return HTTP 202 with a confirmation body containing the assigned `eventId` and `requestId`.
4. IF the event payload is missing any required field (`tenantId`, `journey`, `sessionId`, `eventType`, `payload`), THEN THE Gateway SHALL return HTTP 400 with a structured error body identifying the missing fields.
5. IF the Event_Store is unavailable, THEN THE Gateway SHALL return HTTP 503 and log the failure with `requestId` and error details.
6. THE Gateway SHALL attach a unique `requestId` to every inbound request before processing begins.
7. THE Gateway SHALL add `tenantId` and `journey` context to the stored event record.

---

### Requirement 2: Real-Time Decision API

**User Story:** As a frontend developer, I want to POST a decision request with behavioral context, so that I receive an AI-driven action recommendation in real time.

#### Acceptance Criteria

1. THE Gateway SHALL expose a `POST /decision` endpoint that accepts a decision request payload.
2. WHEN a valid decision request is received, THE Gateway SHALL forward the `context` (Behavioral_Metrics) to the AI_Service `POST /predict` endpoint.
3. WHEN the AI_Service returns a prediction, THE Gateway SHALL apply any configured Rule_Overrides for the given `tenantId` and `journey`.
4. WHEN processing is complete, THE Gateway SHALL return HTTP 200 with a Decision response containing `action`, `message`, `confidence`, and `model_version`.
5. IF the decision request payload is missing any required field (`tenantId`, `journey`, `context`), THEN THE Gateway SHALL return HTTP 400 with a structured error body.
6. IF the AI_Service is unavailable, THEN THE Gateway SHALL return HTTP 503 and log the failure with `requestId` and latency.
7. THE Gateway SHALL persist the decision request and response to the Event_Store `decisions` collection.
8. THE Gateway SHALL include `requestId` and end-to-end latency in the structured log entry for every decision request.

---

### Requirement 3: Request Schema Validation

**User Story:** As a platform operator, I want all inbound API payloads to be validated against defined schemas, so that malformed data never reaches downstream services or storage.

#### Acceptance Criteria

1. THE Gateway SHALL validate every inbound `POST /events` payload against the Event Schema before any processing.
2. THE Gateway SHALL validate every inbound `POST /decision` payload against the Decision Request Schema before any processing.
3. WHEN schema validation fails, THE Gateway SHALL return HTTP 400 before invoking the AI_Service or writing to the Event_Store.
4. THE Gateway SHALL include the list of validation errors in the HTTP 400 response body.

---

### Requirement 4: Shared Data Contracts

**User Story:** As a platform integrator, I want well-defined, versioned data schemas for events and decisions, so that all services and clients can interoperate without ambiguity.

#### Acceptance Criteria

1. THE Platform SHALL define an Event Schema with required fields: `tenantId` (string), `journey` (string), `sessionId` (string), `eventType` (string), `payload` (object).
2. THE Platform SHALL define a Decision Request Schema with required fields: `tenantId` (string), `journey` (string), `context` (object containing Behavioral_Metrics).
3. THE Platform SHALL define a Decision Response Schema with required fields: `action` (string), `message` (string), `confidence` (number between 0 and 1), `model_version` (string).
4. THE Event_Store SHALL persist every event record with the fields: `tenantId`, `journey`, `sessionId`, `timestamp`, `payload`, `eventType`, `requestId`.
5. THE Event_Store SHALL persist every decision record with the fields: `tenantId`, `journey`, `sessionId`, `timestamp`, `request`, `response`, `requestId`.
6. THE Platform SHALL not store any Personally Identifiable Information in model feature fields or decision records.

---

### Requirement 5: AI Prediction Service

**User Story:** As the Gateway, I want to call a dedicated AI service with behavioral metrics, so that I receive a model-generated prediction score and suggested action.

#### Acceptance Criteria

1. THE AI_Service SHALL expose a `POST /predict` endpoint accepting a prediction request containing Behavioral_Metrics: `time_spent`, `keystrokes`, `backspaces`, `focus_count`.
2. WHEN the AI_Service starts up, THE AI_Service SHALL load the ML model artifact from the configured model path before accepting requests.
3. WHEN a valid prediction request is received, THE AI_Service SHALL return a prediction response containing `score` (float), `confidence` (float), `action` (string), and `model_version` (string).
4. IF the model artifact is not found at startup, THEN THE AI_Service SHALL log a startup error and return HTTP 503 for all `POST /predict` requests until a valid model is loaded.
5. IF a prediction request is missing any required Behavioral_Metrics field, THEN THE AI_Service SHALL return HTTP 422 with a structured error body.
6. THE AI_Service SHALL support model routing so that different model artifacts can be selected based on `journey` context passed in the request.

---

### Requirement 6: Training Pipeline

**User Story:** As a data scientist, I want an on-demand training script that fetches stored events, engineers features, trains a model, and saves the artifact, so that the AI_Service can be updated with improved models.

#### Acceptance Criteria

1. THE Training_Pipeline SHALL fetch raw event records from the Event_Store `events` collection for a specified `journey`.
2. THE Training_Pipeline SHALL engineer the Behavioral_Metrics features (`time_spent`, `keystrokes`, `backspaces`, `focus_count`) from the raw event records.
3. WHEN training completes successfully, THE Training_Pipeline SHALL save the trained model artifact to `/models/model_v1.pkl`.
4. THE Training_Pipeline SHALL support retraining on demand by accepting a `journey` parameter at invocation.
5. THE Training_Pipeline SHALL log training metrics (accuracy, sample count, feature importances) to stdout on completion.
6. THE Training_Pipeline SHALL be extensible so that additional model types (e.g., drop-off prediction, fraud detection) can be added without modifying the core pipeline logic.

---

### Requirement 7: JavaScript SDK

**User Story:** As a React developer, I want a minimal JavaScript SDK, so that I can track events and request decisions without directly managing API calls.

#### Acceptance Criteria

1. THE SDK SHALL expose a `trackEvent(eventPayload)` function that sends a `POST /events` request to the Gateway.
2. THE SDK SHALL expose a `getDecision(decisionPayload)` function that sends a `POST /decision` request to the Gateway and returns the Decision response.
3. THE SDK SHALL accept a configuration object at initialization containing at minimum `baseUrl` and `tenantId`.
4. IF the Gateway returns a non-2xx response, THEN THE SDK SHALL surface the error to the caller with the HTTP status code and error body.
5. THE SDK SHALL not expose or log any PII present in event payloads.

---

### Requirement 8: Structured Logging

**User Story:** As a platform operator, I want all services to emit structured JSON logs, so that I can trace requests, measure latency, and diagnose failures across environments.

#### Acceptance Criteria

1. THE Gateway SHALL emit a structured JSON log entry for every inbound request containing: `requestId`, `method`, `path`, `tenantId`, `journey`, `statusCode`, and `latencyMs`.
2. THE Gateway SHALL include model output fields (`action`, `confidence`, `model_version`) in the structured log entry for decision requests.
3. THE AI_Service SHALL emit a structured JSON log entry for every prediction request containing: `requestId`, `journey`, `score`, `confidence`, and `latencyMs`.
4. THE Platform SHALL mask or omit sensitive field values in all log entries so that no PII appears in logs.
5. WHILE running in production environment, THE Gateway SHALL set the log level to `warn` or higher, suppressing debug-level entries.

---

### Requirement 9: Environment Configuration

**User Story:** As a DevOps engineer, I want the Platform to be configurable via environment variables and config files, so that the same codebase can run in local, dev, QA, and production environments without code changes.

#### Acceptance Criteria

1. THE Gateway SHALL read all environment-specific settings (port, MongoDB URI, AI_Service URL, log level) from environment variables at startup.
2. THE AI_Service SHALL read all environment-specific settings (port, model path, log level) from environment variables at startup.
3. THE Platform SHALL provide a `docker-compose.yml` that defines services for `gateway`, `ai-service`, and `mongodb` with environment variable injection.
4. WHEN an environment variable required for startup is missing, THE Gateway SHALL log a descriptive error and exit with a non-zero status code.
5. WHEN an environment variable required for startup is missing, THE AI_Service SHALL log a descriptive error and exit with a non-zero status code.
6. THE Platform SHALL provide per-environment configuration files under `/configs` for local, dev, QA, and production environments.

---

### Requirement 10: Multi-Tenant Isolation

**User Story:** As an enterprise customer, I want my data and decisions to be isolated by tenant, so that no data from one tenant is accessible to or mixed with another tenant's data.

#### Acceptance Criteria

1. THE Event_Store SHALL index the `events` and `decisions` collections on `tenantId` to ensure query isolation.
2. WHEN the Gateway queries or writes to the Event_Store, THE Gateway SHALL always scope the operation by `tenantId`.
3. THE AI_Service SHALL support per-tenant model routing WHERE a tenant-specific model artifact exists for the requested `journey`.
4. THE Gateway SHALL validate that the `tenantId` in the request payload matches the authenticated tenant context before processing.

---

### Requirement 11: Containerized Deployment

**User Story:** As a developer, I want the entire Platform to run with a single `docker-compose up` command, so that I can spin up a fully functional local environment without manual service configuration.

#### Acceptance Criteria

1. THE Platform SHALL provide a `docker-compose.yml` defining the `gateway`, `ai-service`, and `mongodb` services.
2. WHEN `docker-compose up` is executed, THE Platform SHALL start all three services and establish inter-service connectivity.
3. THE `gateway` service SHALL expose its HTTP port to the host machine.
4. THE `ai-service` service SHALL be reachable from the `gateway` service via the internal Docker network.
5. THE `mongodb` service SHALL persist data to a named Docker volume so that data survives container restarts.
6. THE Platform SHALL provide a health check endpoint `GET /health` on both the Gateway and AI_Service that returns HTTP 200 when the service is operational.
