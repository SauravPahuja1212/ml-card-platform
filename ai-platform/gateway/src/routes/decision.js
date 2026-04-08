'use strict'

// Validates: Requirements 4.1, 4.4, 5.1, 5.2, 5.3, 5.4, 5.6, 7.5, 11.1

const fp = require('fastify-plugin')
const validateDecision = require('../validators/decisionSchema')
const aiClient = require('../services/aiClient')
const decisionService = require('../services/decisionService')
const configLoader = require('../services/configLoader')
const decisionRateLimiter = require('../services/decisionRateLimiter')
const { runPipeline } = require('../pipeline/pipelineOrchestrator')
const { validateScope } = require('../rules/scopeValidator')

const PROTECTED_CONTEXT_FIELDS = new Set([
  'race',
  'ethnicity',
  'gender',
  'religion',
  'marital_status',
  'disability',
  'sexual_orientation',
  'age',
])

function sanitizeContext(context = {}) {
  const sanitized = { ...context }
  for (const key of Object.keys(sanitized)) {
    if (PROTECTED_CONTEXT_FIELDS.has(key)) {
      delete sanitized[key]
    }
  }
  return sanitized
}

async function decisionRoutes(fastify) {
  fastify.post('/decision', async (req, reply) => {
    const startMs = Date.now()
    const requestId = req.requestId
    const body = req.body || {}

    // Schema validation — fail fast before any I/O
    const valid = validateDecision(body)
    if (!valid) {
      return reply.code(400).send({ errors: validateDecision.errors })
    }

    const { tenantId, journey, context, sessionId, market, scope, phase, decision_type } = body
    const enrichedContext = sanitizeContext(context || {})

    const rateLimit = decisionRateLimiter.checkAndConsume({ tenantId, sessionId })
    if (!rateLimit.allowed) {
      const retryAfterSeconds = Math.max(1, Math.ceil((rateLimit.retryAfterMs || 0) / 1000))
      req.log.warn({
        requestId,
        tenantId,
        sessionId,
        limit: rateLimit.limit,
        retryAfterMs: rateLimit.retryAfterMs || 0,
      }, 'POST /decision session rate limited')
      return reply
        .header('Retry-After', String(retryAfterSeconds))
        .code(429)
        .send({
          error: 'Too many decision requests for session',
          requestId,
          retryAfterMs: rateLimit.retryAfterMs || 0,
        })
    }

    if (sessionId) {
      try {
        const interventionStats = await decisionService.getInterventionStats(sessionId)
        enrichedContext.interventions_shown = interventionStats.interventionsShown
        if (typeof interventionStats.msSinceLastIntervention === 'number') {
          enrichedContext.ms_since_last_intervention = interventionStats.msSinceLastIntervention
        }
      } catch (err) {
        req.log.error({ requestId, err: err.message }, 'POST /decision intervention stats failed')
      }
    }

    let result
    try {
      result = await runPipeline(
        { requestId, tenantId, journey, sessionId, context: enrichedContext, market, scope, phase, decision_type },
        { aiClient, configLoader }
      )
    } catch (err) {
      if (err.code === 'AI_UNAVAILABLE') {
        const latencyMs = Date.now() - startMs
        req.log.error({
          requestId, tenantId, journey, sessionId,
          latencyMs, statusCode: 503,
        }, 'POST /decision AI service unavailable')
        return reply.code(503).send({ error: 'AI service unavailable', requestId })
      }
      throw err
    }

    const latencyMs = Date.now() - startMs

    // Scope safety at service boundary — never emit an invalid or missing scope.
    const scopeValidation = validateScope(result.scope || {})
    if (!scopeValidation.valid) {
      req.log.error({
        requestId,
        tenantId,
        journey,
        sessionId,
        errors: scopeValidation.errors,
      }, 'POST /decision invalid scope in result')
      return reply.code(500).send({ error: 'Invalid decision scope', requestId })
    }

    req.log.info({
      requestId, tenantId, journey, sessionId,
      latencyMs,
      mlAction: result.mlAction,
      ruleId: result.rule_id,
      experimentVariant: result.experiment_variant,
      finalAction: result.action,
      phase: phase || null,
      decisionType: decision_type || null,
      confidence: result.confidence,
      statusCode: 200,
    }, 'POST /decision success')

    // Persist decision log (non-fatal)
    try {
      await decisionService.insertDecision({
        requestId, tenantId, journey, sessionId, context: enrichedContext,
        request: { phase: phase || null, decision_type: decision_type || null },
        ml: { action: result.mlAction, confidence: result.confidence, model_version: result.model_version },
        rule: { ruleId: result.rule_id, matched: !!result.rule_id },
        experiment: { experimentId: result._meta?.experimentId || null, variant: result.experiment_variant },
        response: {
          action: result.action,
          message: result.message,
          confidence: result.confidence,
          rule_id: result.rule_id,
          experiment_variant: result.experiment_variant,
          model_version: result.model_version,
          scope: result.scope,
          metadata: result.metadata || null,
          latency_ms: result.latency_ms ?? latencyMs,
        },
      })
    } catch (err) {
      req.log.error({ requestId, err: err.message }, 'POST /decision DB persist failed')
    }

    return reply.code(200).send({
      action: result.action,
      message: result.message,
      confidence: result.confidence,
      rule_id: result.rule_id,
      experiment_variant: result.experiment_variant,
      model_version: result.model_version,
      scope: result.scope,
      metadata: result.metadata || null,
      latency_ms: result.latency_ms ?? latencyMs,
      drop_off_risk: result.drop_off_risk ?? null,
      drop_off_confidence: result.drop_off_confidence ?? null,
    })
  })
}

module.exports = fp(decisionRoutes, { name: 'decisionRoutes' })
