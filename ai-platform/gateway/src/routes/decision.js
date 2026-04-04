'use strict';

// Feature: ai-decisioning-sidecar-platform
// Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 8.1, 8.2

const fp = require('fastify-plugin');
const validateDecision = require('../validators/decisionSchema');
const aiClient = require('../services/aiClient');
const { applyOverrides } = require('../rules/overrideEngine');
const decisionService = require('../services/decisionService');

async function decisionRoutes(fastify) {
  fastify.post('/decision', async (req, reply) => {
    const startMs = Date.now();
    const requestId = req.requestId;
    const body = req.body || {};

    // 1. Schema validation — fail fast before any I/O
    const valid = validateDecision(body);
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
      }, 'POST /decision validation failed');

      return reply.code(400).send({ errors: validateDecision.errors });
    }

    const { tenantId, journey, context, sessionId } = body;

    // 2. Call AI_Service
    const prediction = await aiClient.predict(requestId, { tenantId, journey, context });

    if (prediction.error) {
      const latencyMs = Date.now() - startMs;
      req.log.error({
        requestId,
        method: req.method,
        path: req.url,
        tenantId,
        journey,
        statusCode: 503,
        latencyMs,
        aiError: prediction.message,
      }, 'POST /decision AI service unavailable');

      return reply.code(503).send({ error: 'AI service unavailable', requestId });
    }

    // 3. Apply rule overrides
    const finalPrediction = applyOverrides(tenantId, journey, prediction);

    // 4. Persist decision
    try {
      await decisionService.insertDecision({
        requestId,
        tenantId,
        journey,
        sessionId,
        context,
        response: {
          action: finalPrediction.action,
          message: finalPrediction.message,
          confidence: finalPrediction.confidence,
          model_version: finalPrediction.model_version,
        },
      });
    } catch (err) {
      req.log.error({ requestId, err: err.message }, 'POST /decision DB persist failed');
      // Non-fatal: still return the decision to the client
    }

    const latencyMs = Date.now() - startMs;

    // 5. Emit structured log
    req.log.info({
      requestId,
      method: req.method,
      path: req.url,
      tenantId,
      journey,
      statusCode: 200,
      latencyMs,
      action: finalPrediction.action,
      confidence: finalPrediction.confidence,
      model_version: finalPrediction.model_version,
    }, 'POST /decision success');

    // 6. Return decision response
    return reply.code(200).send({
      action: finalPrediction.action,
      message: finalPrediction.message,
      confidence: finalPrediction.confidence,
      model_version: finalPrediction.model_version,
    });
  });
}

module.exports = fp(decisionRoutes, { name: 'decisionRoutes' });
