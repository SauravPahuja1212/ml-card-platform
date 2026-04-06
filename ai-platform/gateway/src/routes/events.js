'use strict';

// Feature: ai-decisioning-sidecar-platform
// Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 3.3, 3.4, 8.1

const fp = require('fastify-plugin');
const validateEvent = require('../validators/eventSchema');
const eventService = require('../services/eventService');
const decisionService = require('../services/decisionService');

async function eventsRoutes(fastify) {
  fastify.post('/events', async (req, reply) => {
    const startMs = Date.now();
    const requestId = req.requestId;
    const body = req.body || {};

    // Schema validation — fail fast before any I/O
    const valid = validateEvent(body);
    if (!valid) {
      const latencyMs = Date.now() - startMs;
      req.log.info({
        requestId,
        method: req.method,
        path: req.url,
        tenantId: body.tenantId,
        journey: body.journey,
        statusCode: 400,
        latencyMs,
      }, 'POST /events validation failed');

      return reply.code(400).send({ errors: validateEvent.errors });
    }

    // Persist event
    try {
      const event = await eventService.insertEvent({ ...body, requestId });
      const latencyMs = Date.now() - startMs;

      // Update outcome in decision log when eventType is completion or drop_off (Req 6.4)
      if ((body.eventType === 'completion' || body.eventType === 'drop_off') && body.sessionId) {
        try {
          await decisionService.updateOutcome(body.sessionId, body.eventType, {
            ...(body.payload || {}),
            interaction: event.interaction || null,
            labels: event.labels || null,
          });
        } catch (outcomeErr) {
          req.log.error({ requestId, err: outcomeErr.message }, 'POST /events outcome update failed');
        }
      }

      req.log.info({
        requestId,
        method: req.method,
        path: req.url,
        tenantId: body.tenantId,
        journey: body.journey,
        statusCode: 202,
        latencyMs,
      }, 'POST /events success');

      return reply.code(202).send({ eventId: event.eventId, requestId });
    } catch (err) {
      const latencyMs = Date.now() - startMs;

      req.log.error({
        requestId,
        method: req.method,
        path: req.url,
        tenantId: body.tenantId,
        journey: body.journey,
        statusCode: 503,
        latencyMs,
        err: err.message,
      }, 'POST /events DB failure');

      return reply.code(503).send({ error: 'Service unavailable', requestId });
    }
  });
}

module.exports = fp(eventsRoutes, { name: 'eventsRoutes' });
