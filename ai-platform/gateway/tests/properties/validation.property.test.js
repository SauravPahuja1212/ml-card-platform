'use strict';

// Feature: ai-decisioning-sidecar-platform, Property 2: Invalid Payload Rejection with Error Details
// Validates: Requirements 1.4, 2.5, 3.3, 3.4

const { describe, test, expect, beforeAll, afterAll, beforeEach } = require('@jest/globals');
const fc = require('fast-check');

// Mock eventService at module level so jest.mock hoisting works correctly
jest.mock('../../src/services/eventService', () => ({
  insertEvent: jest.fn().mockRejectedValue(new Error('should not be called')),
  _resetIndexState: jest.fn(),
}));

beforeAll(() => {
  process.env.PORT = '3004';
  process.env.MONGODB_URI = 'mongodb://localhost:27017/ai-platform-validation-test';
  process.env.AI_SERVICE_URL = 'http://localhost:8000';
  process.env.LOG_LEVEL = 'silent';
  process.env.NODE_ENV = 'test';
  process.env.TENANT_AUTH_SECRET = 'test-secret-key';
});

afterAll(() => {
  jest.resetModules();
});

beforeEach(() => {
  jest.resetModules();
});

const REQUIRED_FIELDS = ['tenantId', 'journey', 'sessionId', 'eventType', 'payload'];

const FULL_VALID_PAYLOAD = {
  tenantId: 'tenant-1',
  journey: 'smart-form',
  sessionId: 'session-abc',
  eventType: 'keystroke',
  payload: { key: 'a' },
};

describe('Property 2: Invalid Payload Rejection with Error Details', () => {
  test(
    'for any payload missing one or more required fields, POST /events returns 400 with non-empty errors array before any DB write',
    async () => {
      const eventService = require('../../src/services/eventService');
      const { buildServer } = require('../../src/server');
      const app = buildServer();
      await app.ready();

      // Generator: pick a non-empty subset of required fields to remove
      const missingFieldsArb = fc
        .subarray(REQUIRED_FIELDS, { minLength: 1 })
        .filter((arr) => arr.length > 0);

      await fc.assert(
        fc.asyncProperty(missingFieldsArb, async (fieldsToRemove) => {
          const incompletePayload = { ...FULL_VALID_PAYLOAD };
          for (const field of fieldsToRemove) {
            delete incompletePayload[field];
          }

          eventService.insertEvent.mockClear();

          const res = await app.inject({
            method: 'POST',
            url: '/events',
            headers: {
              'x-tenant-id': 'tenant-1',
              'x-api-key': 'test-secret-key',
            },
            payload: incompletePayload,
          });

          // Must return 400
          expect(res.statusCode).toBe(400);

          const body = JSON.parse(res.body);

          // errors array must be present and non-empty
          expect(Array.isArray(body.errors)).toBe(true);
          expect(body.errors.length).toBeGreaterThan(0);

          // DB must NOT have been called
          expect(eventService.insertEvent).not.toHaveBeenCalled();
        }),
        { numRuns: 100 }
      );

      await app.close();
    },
    30000
  );
});
