# AI Decisioning Sidecar Platform

A production-grade, multi-tenant AI decisioning platform that runs as a standalone sidecar service. It ingests behavioral events from any frontend, serves real-time AI-driven decisions, and stores data for ML model training.

## Architecture

```
Frontend / SDK  →  Gateway (Node.js/Fastify :3000)  →  AI Service (Python/FastAPI :8000)
                          ↕
                   MongoDB (:27017)
```

| Service      | Language    | Port  | Role                                      |
|--------------|-------------|-------|-------------------------------------------|
| gateway      | Node.js 20  | 3000  | Request routing, validation, rule engine  |
| ai-service   | Python 3.11 | 8000  | ML model serving (internal only)          |
| mongodb      | MongoDB 7   | 27017 | Event and decision storage (internal only)|

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) 24+
- [Docker Compose](https://docs.docker.com/compose/) v2+

## Running Locally

### 1. Clone and enter the platform directory

```bash
git clone <repo-url>
cd ai-platform
```

### 2. Configure environment

Copy and edit the local config (values are pre-filled for local Docker use):

```bash
cp configs/local.env configs/local.env.local   # optional: keep a personal override
```

Key variables in `configs/local.env`:

| Variable           | Default                                  | Description                        |
|--------------------|------------------------------------------|------------------------------------|
| PORT               | 3000                                     | Gateway HTTP port                  |
| MONGODB_URI        | mongodb://mongodb:27017/ai-platform      | MongoDB connection string          |
| AI_SERVICE_URL     | http://ai-service:8000                   | Internal AI service URL            |
| LOG_LEVEL          | debug                                    | Logging verbosity                  |
| NODE_ENV           | development                              | Runtime environment                |
| TENANT_AUTH_SECRET | local-dev-secret-change-me               | Secret for tenant auth validation  |
| MODEL_PATH         | /models                                  | Path to ML model artifacts         |

### 3. Start all services

```bash
docker compose up --build
```

All three services start with health checks. The gateway is ready when you see:

```
gateway  | {"level":"info","msg":"Server listening on port 3000"}
```

### 4. Stop services

```bash
docker compose down          # stop containers, keep mongo-data volume
docker compose down -v       # stop containers AND delete mongo-data volume
```

## API Reference

### Health Checks

```bash
# Gateway health
curl http://localhost:3000/health

# Response
{"status":"ok","service":"gateway","timestamp":"2024-01-01T00:00:00.000Z"}
```

### POST /events — Ingest a behavioral event

```bash
curl -X POST http://localhost:3000/events \
  -H "Content-Type: application/json" \
  -d '{
    "tenantId": "acme-corp",
    "journey": "smart-form",
    "sessionId": "sess-abc123",
    "eventType": "keystroke",
    "payload": {
      "field": "email",
      "keystrokes": 12,
      "backspaces": 2,
      "time_spent": 4500
    }
  }'

# Response 202
{
  "eventId": "550e8400-e29b-41d4-a716-446655440000",
  "requestId": "7f3d9a1b-2c4e-4f5a-8b6d-1e2f3a4b5c6d"
}
```

### POST /decision — Get a real-time AI decision

```bash
curl -X POST http://localhost:3000/decision \
  -H "Content-Type: application/json" \
  -d '{
    "tenantId": "acme-corp",
    "journey": "smart-form",
    "context": {
      "time_spent": 12000,
      "keystrokes": 45,
      "backspaces": 8,
      "focus_count": 3
    }
  }'

# Response 200
{
  "action": "show_help",
  "message": "It looks like you might need some assistance.",
  "confidence": 0.87,
  "model_version": "v1.0.0"
}
```

## Frontend SDK Usage

Install the SDK (once published):

```bash
npm install @ai-platform/sdk
```

Initialize and use in your React app:

```typescript
import { createClient } from '@ai-platform/sdk';

const sidecar = createClient({
  baseUrl: 'http://localhost:3000',
  tenantId: 'acme-corp',
});

// Track a behavioral event
async function onFieldChange(field: string, stats: object) {
  const result = await sidecar.trackEvent({
    journey: 'smart-form',
    sessionId: 'sess-abc123',
    eventType: 'field_interaction',
    payload: { field, ...stats },
  });
  console.log('Event tracked:', result.eventId);
}

// Request an AI decision
async function getFormAssistance(metrics: object) {
  const decision = await sidecar.getDecision({
    journey: 'smart-form',
    context: {
      time_spent: 12000,
      keystrokes: 45,
      backspaces: 8,
      focus_count: 3,
    },
  });

  if (decision.action === 'show_help') {
    showHelpPanel(decision.message);
  }
}
```

The SDK automatically injects `tenantId` into every request. Non-2xx responses throw a `SidecarError` with `status` and `body` fields.

## Environment Configs

Pre-built config files live in `configs/`:

| File              | NODE_ENV    | LOG_LEVEL | Notes                          |
|-------------------|-------------|-----------|--------------------------------|
| local.env         | development | debug     | Docker Compose local dev       |
| dev.env           | development | info      | Shared dev environment         |
| qa.env            | test        | info      | QA / staging environment       |
| production.env    | production  | warn      | Production (update secrets!)   |

To switch environments, update the `env_file` path in `docker-compose.yml` or pass `--env-file` to Docker Compose:

```bash
docker compose --env-file configs/qa.env up
```

## Project Structure

```
ai-platform/
├── gateway/          # Node.js/Fastify API gateway
│   ├── src/
│   └── Dockerfile
├── ai-service/       # Python/FastAPI ML prediction service
│   ├── app/
│   └── Dockerfile
├── training/         # Python training pipeline scripts
├── models/           # ML model artifacts (.pkl files)
├── sdk/              # TypeScript client SDK
├── configs/          # Per-environment .env files
│   ├── local.env
│   ├── dev.env
│   ├── qa.env
│   └── production.env
├── docker-compose.yml
└── README.md
```

## Running Tests

```bash
# Gateway (Jest)
cd gateway && npm test

# AI Service (pytest)
cd ai-service && pytest

# Training Pipeline (pytest)
cd training && pytest

# SDK (Jest)
cd sdk && npm test
```
