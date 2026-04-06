'use strict';

// Feature: ai-decisioning-sidecar-platform, Property 1: Event Ingestion Round-Trip
// Validates: Requirements 1.2, 1.3, 1.7, 4.4

const { describe, test, expect, beforeAll, afterAll, beforeEach } = require('@jest/globals');
const fc = require('fast-check');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { MongoClient } = require('mongodb');

let mongod;
let mongoClient;
let mongoUri;

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  mongoUri = mongod.getUri();

  process.env.PORT = '3003';
  process.env.MONGODB_URI = mongoUri + 'ai-platform-prop-test';
  process.env.AI_SERVICE_URL = 'http://localhost:8000';
  process.env.LOG_LEVEL = 'silent';
  process.env.NODE_ENV = 'test';
  process.env.TENANT_AUTH_SECRET = 'test-secret-key';

  mongoClient = new MongoClient(mongoUri);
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

describe('Property 1: Event Ingestion Round-Trip', () => {
  test(
    'for any valid event payload, POST /events returns 202 with non-empty eventId and requestId, and event is stored in MongoDB',
    async () => {
      const { connectDb, closeDb } = require('../../src/db/mongo');
      const { buildServer } = require('../../src/server');
      const { _resetIndexState } = require('../../src/services/eventService');
      _resetIndexState();

      const app = buildServer();
      await connectDb();
      await app.ready();

      // Arbitrary generator for valid event payloads
      const validPayloadArb = fc.record({
        tenantId: fc.string({ minLength: 1, maxLength: 50 }),
        journey: fc.string({ minLength: 1, maxLength: 50 }),
        sessionId: fc.string({ minLength: 1, maxLength: 50 }),
        eventType: fc.string({ minLength: 1, maxLength: 50 }),
        payload: fc.record({
          key: fc.string({ minLength: 0, maxLength: 20 }),
        }),
      });

      await fc.assert(
        fc.asyncProperty(validPayloadArb, async (eventPayload) => {
          const res = await app.inject({
            method: 'POST',
            url: '/events',
            headers: {
              'x-tenant-id': eventPayload.tenantId,
              'x-api-key': 'test-secret-key',
            },
            payload: eventPayload,
          });

          // Must return 202
          expect(res.statusCode).toBe(202);

          const body = JSON.parse(res.body);

          // eventId must be a non-empty string
          expect(typeof body.eventId).toBe('string');
          expect(body.eventId.length).toBeGreaterThan(0);

          // requestId must be a non-empty string
          expect(typeof body.requestId).toBe('string');
          expect(body.requestId.length).toBeGreaterThan(0);

          // Verify the event is retrievable from MongoDB with all original fields
          const db = mongoClient.db('ai-platform-prop-test');
          const stored = await db.collection('events').findOne({ eventId: body.eventId });

          expect(stored).not.toBeNull();
          expect(stored.tenantId).toBe(eventPayload.tenantId);
          expect(stored.journey).toBe(eventPayload.journey);
          expect(stored.sessionId).toBe(eventPayload.sessionId);
          expect(stored.eventType).toBe(eventPayload.eventType);
          expect(stored.payload).toEqual(eventPayload.payload);
          expect(stored.interaction).toBeDefined();
          expect(stored.interaction.session_id).toBe(eventPayload.sessionId);
          expect(stored.interaction.features).toBeDefined();
          expect(typeof stored.interaction.features.time_spent).toBe('number');
          expect(stored.timestamp).toBeInstanceOf(Date);
          expect(stored.requestId).toBe(body.requestId);
        }),
        { numRuns: 100 }
      );

      await app.close();
      await closeDb();
    },
    60000
  );
});
