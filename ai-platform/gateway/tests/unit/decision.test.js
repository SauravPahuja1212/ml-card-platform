'use strict';

// Unit tests for POST /decision
// Validates: Requirements 2.4, 2.5, 2.6, 2.3

const { describe, test, expect, beforeAll, afterAll, beforeEach } = require('@jest/globals');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { MongoClient } = require('mongodb');

let mongod;
let mongoClient;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();

  process.env.PORT = '3003';
  process.env.MONGODB_URI = uri + 'ai-platform-decision-test';
  process.env.AI_SERVICE_URL = 'http://localhost:8000';
  process.env.LOG_LEVEL = 'silent';
  process.env.NODE_ENV = 'test';
  process.env.TENANT_AUTH_SECRET = 'test-secret-key';

  mongoClient = new MongoClient(uri);
  await mongoClient.connect();
});

afterAll(async () => {
  await mongoClient.close();
  await mongod.stop();
  jest.resetModules();
});

beforeEach(() => {
  jest.resetModules();
});

const VALID_PAYLOAD = {
  tenantId: 'tenant-1',
  journey: 'smart-form',
  scope: { type: 'FIELD', field: 'annualIncome', section: 'employment' },
  context: {
    time_spent: 120,
    keystrokes: 45,
    backspaces: 3,
    focus_count: 2,
  },
};

describe('POST /decision', () => {
  test('valid request → 200 with action, message, confidence, model_version', async () => {
    jest.mock('../../src/services/aiClient', () => ({
      predict: jest.fn().mockResolvedValue({
        action: 'continue',
        message: 'Keep going!',
        confidence: 0.85,
        model_version: 'v1.0.0',
      }),
    }));
    jest.mock('../../src/services/decisionService', () => ({
      insertDecision: jest.fn().mockResolvedValue({}),
      _resetIndexState: jest.fn(),
    }));

    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');
    const app = buildServer();
    await connectDb();
    await app.ready();

    const res = await app.inject({
      method: 'POST',
      url: '/decision',
      headers: {
        'x-tenant-id': 'tenant-1',
        'x-api-key': 'test-secret-key',
      },
      payload: VALID_PAYLOAD,
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(typeof body.action).toBe('string');
    expect(typeof body.message).toBe('string');
    expect(typeof body.confidence).toBe('number');
    expect(typeof body.model_version).toBe('string');
    expect(body.action).toBe('NO_ACTION');
    expect(body.confidence).toBe(0.85);

    await app.close();
    await closeDb();
  });

  const REQUIRED_FIELDS = ['tenantId', 'journey', 'scope', 'context'];

  for (const field of REQUIRED_FIELDS) {
    test(`missing ${field} → 400 with errors[]`, async () => {
      jest.mock('../../src/services/aiClient', () => ({
        predict: jest.fn(),
      }));
      jest.mock('../../src/services/decisionService', () => ({
        insertDecision: jest.fn(),
        _resetIndexState: jest.fn(),
      }));

      const { connectDb, closeDb } = require('../../src/db/mongo');
      const { buildServer } = require('../../src/server');
      const app = buildServer();
      await connectDb();
      await app.ready();

      const incompletePayload = { ...VALID_PAYLOAD };
      delete incompletePayload[field];

      const res = await app.inject({
        method: 'POST',
        url: '/decision',
        headers: {
          'x-tenant-id': 'tenant-1',
          'x-api-key': 'test-secret-key',
        },
        payload: incompletePayload,
      });

      expect(res.statusCode).toBe(400);
      const body = JSON.parse(res.body);
      expect(Array.isArray(body.errors)).toBe(true);
      expect(body.errors.length).toBeGreaterThan(0);

      await app.close();
      await closeDb();
    });
  }

  test('missing context field (keystrokes) → 400', async () => {
    jest.mock('../../src/services/aiClient', () => ({
      predict: jest.fn(),
    }));
    jest.mock('../../src/services/decisionService', () => ({
      insertDecision: jest.fn(),
      _resetIndexState: jest.fn(),
    }));

    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');
    const app = buildServer();
    await connectDb();
    await app.ready();

    const incompletePayload = {
      ...VALID_PAYLOAD,
      context: { time_spent: 120, backspaces: 3, focus_count: 2 }, // missing keystrokes
    };

    const res = await app.inject({
      method: 'POST',
      url: '/decision',
      headers: {
        'x-tenant-id': 'tenant-1',
        'x-api-key': 'test-secret-key',
      },
      payload: incompletePayload,
    });

    expect(res.statusCode).toBe(400);
    const body = JSON.parse(res.body);
    expect(Array.isArray(body.errors)).toBe(true);

    await app.close();
    await closeDb();
  });

  test('AI service unavailable → 503 with requestId', async () => {
    jest.mock('../../src/services/aiClient', () => ({
      predict: jest.fn().mockResolvedValue({ error: true, message: 'AI service connection error' }),
    }));
    jest.mock('../../src/services/decisionService', () => ({
      insertDecision: jest.fn(),
      _resetIndexState: jest.fn(),
    }));

    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');
    const app = buildServer();
    await connectDb();
    await app.ready();

    const res = await app.inject({
      method: 'POST',
      url: '/decision',
      headers: {
        'x-tenant-id': 'tenant-1',
        'x-api-key': 'test-secret-key',
      },
      payload: VALID_PAYLOAD,
    });

    expect(res.statusCode).toBe(503);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('AI service unavailable');
    expect(typeof body.requestId).toBe('string');

    await app.close();
    await closeDb();
  });

  test('low-confidence fallback keeps action as NO_ACTION', async () => {
    jest.mock('../../src/services/aiClient', () => ({
      predict: jest.fn().mockResolvedValue({
        action: 'pause',
        message: 'Take a break.',
        confidence: 0.3,
        model_version: 'v1.0.0',
      }),
    }));
    jest.mock('../../src/services/decisionService', () => ({
      insertDecision: jest.fn().mockResolvedValue({}),
      _resetIndexState: jest.fn(),
    }));

    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');
    const app = buildServer();
    await connectDb();
    await app.ready();

    const res = await app.inject({
      method: 'POST',
      url: '/decision',
      headers: {
        'x-tenant-id': 'tenant-1',
        'x-api-key': 'test-secret-key',
      },
      payload: VALID_PAYLOAD,
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.action).toBe('NO_ACTION');
    expect(typeof body.message).toBe('string');
    expect(body.message.length).toBeGreaterThan(0);
    // confidence and model_version should be preserved from AI response
    expect(body.confidence).toBe(0.3);
    expect(body.model_version).toBe('v1.0.0');

    await app.close();
    await closeDb();
  });

  test('session-scoped decision rate limit returns 429 after threshold', async () => {
    process.env.DECISION_RATE_LIMIT_MAX = '2';
    process.env.DECISION_RATE_LIMIT_WINDOW_MS = '60000';

    jest.mock('../../src/services/aiClient', () => ({
      predict: jest.fn().mockResolvedValue({
        action: 'continue',
        message: 'ok',
        confidence: 0.9,
        model_version: 'v1.0.0',
      }),
    }));
    jest.mock('../../src/services/decisionService', () => ({
      insertDecision: jest.fn().mockResolvedValue({}),
      _resetIndexState: jest.fn(),
    }));

    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');
    const app = buildServer();
    await connectDb();
    await app.ready();

    const payload = { ...VALID_PAYLOAD, sessionId: 'session-rate-limit-1' };

    const first = await app.inject({
      method: 'POST',
      url: '/decision',
      headers: {
        'x-tenant-id': 'tenant-1',
        'x-api-key': 'test-secret-key',
      },
      payload,
    });
    expect(first.statusCode).toBe(200);

    const second = await app.inject({
      method: 'POST',
      url: '/decision',
      headers: {
        'x-tenant-id': 'tenant-1',
        'x-api-key': 'test-secret-key',
      },
      payload,
    });
    expect(second.statusCode).toBe(200);

    const third = await app.inject({
      method: 'POST',
      url: '/decision',
      headers: {
        'x-tenant-id': 'tenant-1',
        'x-api-key': 'test-secret-key',
      },
      payload,
    });
    expect(third.statusCode).toBe(429);
    expect(third.headers['retry-after']).toBeDefined();
    const body = JSON.parse(third.body);
    expect(body.error).toBe('Too many decision requests for session');
    expect(typeof body.retryAfterMs).toBe('number');
    expect(body.retryAfterMs).toBeGreaterThan(0);

    await app.close();
    await closeDb();

    delete process.env.DECISION_RATE_LIMIT_MAX;
    delete process.env.DECISION_RATE_LIMIT_WINDOW_MS;
  });
});
