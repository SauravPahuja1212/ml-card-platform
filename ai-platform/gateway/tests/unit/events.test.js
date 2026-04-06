'use strict';

// Unit tests for POST /events
// Validates: Requirements 1.2, 1.3, 1.4, 1.5

const { describe, test, expect, beforeAll, afterAll, beforeEach } = require('@jest/globals');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { MongoClient } = require('mongodb');

let mongod;
let mongoClient;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();

  process.env.PORT = '3002';
  process.env.MONGODB_URI = uri + 'ai-platform-test';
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

function buildApp() {
  const { connectDb, closeDb } = require('../../src/db/mongo');
  const { buildServer } = require('../../src/server');
  return { buildServer, connectDb, closeDb };
}

const VALID_PAYLOAD = {
  tenantId: 'tenant-1',
  journey: 'smart-form',
  sessionId: 'session-abc',
  eventType: 'keystroke',
  payload: { key: 'a', count: 5 },
};

describe('POST /events', () => {
  test('valid payload → 202 with eventId and requestId', async () => {
    const { buildServer, connectDb, closeDb } = buildApp();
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
      payload: VALID_PAYLOAD,
    });

    expect(res.statusCode).toBe(202);
    const body = JSON.parse(res.body);
    expect(typeof body.eventId).toBe('string');
    expect(body.eventId.length).toBeGreaterThan(0);
    expect(typeof body.requestId).toBe('string');
    expect(body.requestId.length).toBeGreaterThan(0);

    const db = mongoClient.db('ai-platform-test');
    const stored = await db.collection('events').findOne({ eventId: body.eventId });
    expect(stored).not.toBeNull();
    expect(stored.interaction).toBeDefined();
    expect(stored.interaction.session_id).toBe(VALID_PAYLOAD.sessionId);
    expect(stored.interaction.features.time_spent).toBe(0);
    expect(stored.interaction.features.keystrokes).toBe(0);
    expect(stored.labels).toBeDefined();
    expect(stored.labels.completion).toBe(0);

    await app.close();
    await closeDb();
  });

  const REQUIRED_FIELDS = ['tenantId', 'journey', 'sessionId', 'eventType', 'payload'];

  for (const field of REQUIRED_FIELDS) {
    test(`missing ${field} → 400 with field named in errors[]`, async () => {
      const { buildServer, connectDb, closeDb } = buildApp();
      const app = buildServer();
      await connectDb();
      await app.ready();

      const incompletePayload = { ...VALID_PAYLOAD };
      delete incompletePayload[field];

      const res = await app.inject({
        method: 'POST',
        url: '/events',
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

      // At least one error should reference the missing field
      const errorText = JSON.stringify(body.errors);
      expect(errorText).toContain(field);

      await app.close();
      await closeDb();
    });
  }

  test('DB unavailable → 503 with requestId', async () => {
    const { buildServer } = require('../../src/server');
    const app = buildServer();

    // Mock eventService to throw a DB error
    jest.mock('../../src/services/eventService', () => ({
      insertEvent: jest.fn().mockRejectedValue(new Error('DB connection failed')),
      _resetIndexState: jest.fn(),
    }));

    await app.ready();

    const res = await app.inject({
      method: 'POST',
      url: '/events',
      headers: {
        'x-tenant-id': 'tenant-1',
        'x-api-key': 'test-secret-key',
      },
      payload: VALID_PAYLOAD,
    });

    expect(res.statusCode).toBe(503);
    const body = JSON.parse(res.body);
    expect(body.error).toBe('Service unavailable');
    expect(typeof body.requestId).toBe('string');

    await app.close();
  });
});
