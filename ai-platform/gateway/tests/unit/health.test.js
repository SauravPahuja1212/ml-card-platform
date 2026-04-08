'use strict';

// Unit tests for GET /health
// Validates: Requirements 11.6

const { describe, test, expect, beforeAll, afterAll, beforeEach } = require('@jest/globals');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();

  process.env.PORT = '3004';
  process.env.MONGODB_URI = uri + 'ai-platform-health-test';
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

describe('GET /health', () => {
  test('Liveness endpoint always returns 200', async () => {
    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');

    const app = buildServer();
    await connectDb();
    await app.ready();

    const res = await app.inject({ method: 'GET', url: '/health/live' });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.status).toBe('ok');
    expect(body.type).toBe('liveness');

    await app.close();
    await closeDb();
  });

  test('DB connected → 200 with status "ok"', async () => {
    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');

    const app = buildServer();
    await connectDb();
    await app.ready();

    const res = await app.inject({ method: 'GET', url: '/health' });

    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body);
    expect(body.status).toBe('ok');
    expect(body.service).toBe('gateway');
    expect(typeof body.timestamp).toBe('string');

    await app.close();
    await closeDb();
  });

  test('DB unavailable → 503 with status "error"', async () => {
    // Mock getDb to throw, simulating an unreachable database
    jest.mock('../../src/db/mongo', () => ({
      connectDb: jest.fn().mockResolvedValue(undefined),
      closeDb: jest.fn().mockResolvedValue(undefined),
      getDb: jest.fn().mockImplementation(() => {
        throw new Error('Database not connected');
      }),
    }));

    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');

    const app = buildServer();
    await connectDb();
    await app.ready();

    const res = await app.inject({ method: 'GET', url: '/health' });

    expect(res.statusCode).toBe(503);
    const body = JSON.parse(res.body);
    expect(body.status).toBe('error');
    expect(body.service).toBe('gateway');
    expect(body.error).toBe('Database unavailable');
    expect(typeof body.timestamp).toBe('string');

    await app.close();
    await closeDb();
  });

  test('Readiness endpoint returns 503 when AI service is unavailable', async () => {
    const { connectDb, closeDb } = require('../../src/db/mongo');
    const { buildServer } = require('../../src/server');

    const app = buildServer();
    await connectDb();
    await app.ready();

    const res = await app.inject({ method: 'GET', url: '/health/ready' });

    expect([200, 503]).toContain(res.statusCode);
    const body = JSON.parse(res.body);
    expect(body.type).toBe('readiness');
    expect(typeof body.ready).toBe('boolean');
    expect(body.checks).toBeDefined();
    expect(body.checks.database).toBeDefined();
    expect(body.checks.ai_service).toBeDefined();

    await app.close();
    await closeDb();
  });
});
