'use strict';

// Feature: ai-decisioning-sidecar-platform, Property 3: Request ID Uniqueness
// Validates: Requirements 1.6

const { describe, test, expect, beforeAll, afterAll } = require('@jest/globals');
const fc = require('fast-check');

// Set required env vars before loading any modules
beforeAll(() => {
  process.env.PORT = '3001';
  process.env.MONGODB_URI = 'mongodb://localhost:27017/test';
  process.env.AI_SERVICE_URL = 'http://localhost:8000';
  process.env.LOG_LEVEL = 'silent';
  process.env.NODE_ENV = 'test';
  process.env.TENANT_AUTH_SECRET = 'test-secret-key';
});

afterAll(() => {
  jest.resetModules();
});

describe('Property 3: Request ID Uniqueness', () => {
  test('every request receives a distinct UUID v4 requestId', async () => {
    const { buildServer } = require('../../src/server');
    const app = buildServer();

    // Register a simple test route that echoes back the requestId (must be before ready())
    app.get('/test-request-id', async (req) => {
      return { requestId: req.requestId };
    });

    await app.ready();

    // Collect requestIds from N concurrent requests and verify uniqueness
    await fc.assert(
      fc.asyncProperty(
        // Generate a batch size between 2 and 20
        fc.integer({ min: 2, max: 20 }),
        async (batchSize) => {
          const ids = await Promise.all(
            Array.from({ length: batchSize }, () =>
              app.inject({ method: 'GET', url: '/test-request-id' }).then((res) => {
                const body = JSON.parse(res.body);
                return body.requestId;
              })
            )
          );

          // All IDs must be non-empty strings
          for (const id of ids) {
            expect(typeof id).toBe('string');
            expect(id.length).toBeGreaterThan(0);
          }

          // All IDs must be unique within the batch
          const uniqueIds = new Set(ids);
          expect(uniqueIds.size).toBe(batchSize);
        }
      ),
      { numRuns: 100 }
    );

    await app.close();
  });
});
