'use strict';

// Validates: Requirements 11.6

const fp = require('fastify-plugin');
const { checkDatabase, buildReadinessReport } = require('../services/healthService');

async function healthRoutes(fastify) {
  fastify.get('/health/live', async (req, reply) => {
    return reply.code(200).send({
      status: 'ok',
      service: 'gateway',
      timestamp: new Date().toISOString(),
      type: 'liveness',
    });
  });

  fastify.get('/health', async (req, reply) => {
    const timestamp = new Date().toISOString();
    const db = await checkDatabase();
    if (db.ok) {
      return reply.code(200).send({
        status: 'ok',
        service: 'gateway',
        timestamp,
      });
    }

    req.log.error({ err: db.detail || db.error }, 'GET /health DB ping failed');

    return reply.code(503).send({
      status: 'error',
      service: 'gateway',
      error: 'Database unavailable',
      timestamp,
    });
  });

  fastify.get('/health/ready', async (req, reply) => {
    const timestamp = new Date().toISOString();
    const report = await buildReadinessReport();
    const statusCode = report.ready ? 200 : 503;
    return reply.code(statusCode).send({
      status: report.ready ? 'ok' : 'error',
      service: 'gateway',
      type: 'readiness',
      ready: report.ready,
      checks: report.checks,
      requirements: report.requirements,
      timestamp,
    });
  });
}

module.exports = fp(healthRoutes, { name: 'healthRoutes' });
