'use strict';

// Feature: ai-decisioning-sidecar-platform
// Validates: Requirements 10.4

const fp = require('fastify-plugin');
const config = require('../config');

/**
 * Fastify plugin that validates tenant authentication on every request.
 *
 * For the POC, uses API key-based auth:
 *   - X-Tenant-ID header must be present
 *   - X-API-Key header must match TENANT_AUTH_SECRET
 *   - For POST routes, X-Tenant-ID must match the tenantId in the request body
 *
 * GET /health is exempt from auth checks.
 *
 * Validates: Requirements 10.4
 */
async function tenantAuthPlugin(fastify) {
  fastify.addHook('onRequest', async (req, reply) => {
    // Skip auth for health check and CORS preflight
    if (req.method === 'GET' && req.url === '/health') {
      return;
    }
    if (req.method === 'OPTIONS') {
      return;
    }

    const requestId = req.requestId;
    const tenantId = req.headers['x-tenant-id'];
    const apiKey = req.headers['x-api-key'];

    // Validate X-API-Key is present and matches secret
    if (!apiKey || apiKey !== config.tenantAuthSecret) {
      return reply.code(401).send({ error: 'Unauthorized', requestId });
    }

    // Validate X-Tenant-ID is present
    if (!tenantId) {
      return reply.code(401).send({ error: 'Unauthorized', requestId });
    }

    // For POST routes, validate X-Tenant-ID matches body tenantId
    if (req.method === 'POST') {
      // Body is not yet parsed at onRequest — defer to preHandler
      // We attach tenantId from header for later validation
      req.authenticatedTenantId = tenantId;
    }
  });

  // For POST routes: validate header tenantId matches body tenantId after body is parsed
  fastify.addHook('preHandler', async (req, reply) => {
    if (req.method !== 'POST') return;
    if (req.url === '/health') return;

    const requestId = req.requestId;
    const headerTenantId = req.headers['x-tenant-id'];
    const bodyTenantId = req.body && req.body.tenantId;

    if (bodyTenantId && headerTenantId !== bodyTenantId) {
      return reply.code(401).send({ error: 'Unauthorized', requestId });
    }
  });
}

module.exports = fp(tenantAuthPlugin, {
  name: 'tenantAuth',
});
