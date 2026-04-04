'use strict';

// Feature: ai-decisioning-sidecar-platform
// Validates: Requirements 11.6

const fp = require('fastify-plugin');
const { getDb } = require('../db/mongo');

async function healthRoutes(fastify) {
  fastify.get('/health', async (req, reply) => {
    const timestamp = new Date().toISOString();

    try {
      const db = getDb();
      await db.command({ ping: 1 });

      return reply.code(200).send({
        status: 'ok',
        service: 'gateway',
        timestamp,
      });
    } catch (err) {
      req.log.error({ err: err.message }, 'GET /health DB ping failed');

      return reply.code(503).send({
        status: 'error',
        service: 'gateway',
        error: 'Database unavailable',
        timestamp,
      });
    }
  });
}

module.exports = fp(healthRoutes, { name: 'healthRoutes' });
