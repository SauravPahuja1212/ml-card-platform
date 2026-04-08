'use strict';

// Unit tests for tenantAuth middleware
// Validates: Requirements 10.4

const { describe, test, expect, beforeAll, afterAll, beforeEach } = require('@jest/globals');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();

  process.env.PORT = '3005';
  process.env.MONGODB_URI = uri + 'ai-platform-auth-test';
  process.env.AI_SERVICE_URL = 'http://localhost:8000';
  process.env.LOG_LEVEL = 'silent';
  process.env.NODE_ENV = 'test';
  process.env.TENANT_AUTH_SECRET = 'test-secret-key';
});

afterAll(async () => {
  await mongod.stop();
  jest.resetModules();
});

beforeEach(() => {
  jest.resetModules();
});

const VALID_EVENT_PAYLOAD = {
  tenantId: 'tenant-1',
  journey: 'smart-form',
  sessionId: 'session-abc',
  eventType: 'keystroke',
  payload: { key: 'a' },
};

describe('tenantAuth middleware', () => {
  test('valid X-Tenant-ID + X-API-Key → request proceeds (202)', async () => {
    jest.mock('../../src/services/eventService', () => ({
      insertEvent: jest.fn().mockResolvedValue({ eventId: 'evt-123' }),
      _resetIndexState: jest.fn(),
    }));

    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');
    const app = buildServer();
    await connectDb();
    await app.ready();

    const res = await app.inject({
      method: 'POST',
      url: '/events',
      headers: {
        'x-tenant-id': 'tenant-1',
        'x-api-key': 'test-secret-key',
      },
      payload: VALID_EVENT_PAYLOAD,
    });

    expect(res.statusCode).toBe(202);
    const body = JSON.parse(res.body);
    expect(body.eventId).toBeDefined();
    expect(body.requestId).toBeDefined();

    await app.close();
    await closeDb();
  });

  test('missing X-API-Key → 401', async () => {
    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');
    const app = buildServer();
    await connectDb();
    await app.ready();

    const res = await app.inject({
      method: 'POST',
      url: '/events',
      headers: {
        'x-tenant-id': 'tenant-1',
        // no x-api-key
      },
      payload: VALID_EVENT_PAYLOAD,
    });

    expect(res.statusCode).toBe(401);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('Unauthorized');
    expect(body.requestId).toBeDefined();

    await app.close();
    await closeDb();
  });

  test('wrong X-API-Key → 401', async () => {
    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');
    const app = buildServer();
    await connectDb();
    await app.ready();

    const res = await app.inject({
      method: 'POST',
      url: '/events',
      headers: {
        'x-tenant-id': 'tenant-1',
        'x-api-key': 'wrong-key',
      },
      payload: VALID_EVENT_PAYLOAD,
    });

    expect(res.statusCode).toBe(401);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('Unauthorized');

    await app.close();
    await closeDb();
  });

  test('X-Tenant-ID mismatch with body tenantId → 401', async () => {
    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');
    const app = buildServer();
    await connectDb();
    await app.ready();

    const res = await app.inject({
      method: 'POST',
      url: '/events',
      headers: {
        'x-tenant-id': 'tenant-OTHER',
        'x-api-key': 'test-secret-key',
      },
      payload: VALID_EVENT_PAYLOAD, // tenantId: 'tenant-1'
    });

    expect(res.statusCode).toBe(401);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('Unauthorized');

    await app.close();
    await closeDb();
  });

  test('GET /health skips auth → 200', async () => {
    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');
    const app = buildServer();
    await connectDb();
    await app.ready();

    // No auth headers at all
    const res = await app.inject({
      method: 'GET',
      url: '/health',
    });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.status).toBe('ok');

    await app.close();
    await closeDb();
  });

  test('GET /health/ready skips auth (returns readiness code)', async () => {
    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');
    const app = buildServer();
    await connectDb();
    await app.ready();

    const res = await app.inject({
      method: 'GET',
      url: '/health/ready',
    });

    expect([200, 503]).toContain(res.statusCode);
    const body = JSON.parse(res.body);
    expect(body.type).toBe('readiness');

    await app.close();
    await closeDb();
  });
});
