'use strict'

// Feature: ai-decisioning-platform-v2
// Validates: Requirements 6.4, 6.5, 13.1, 13.2

const { getDb } = require('../db/mongo')
const { validateScope } = require('../rules/scopeValidator')

let indexesCreated = false
const ACTIONABLE_ACTIONS = new Set([
  'SHOW_TOOLTIP',
  'MARK_OPTIONAL',
  'COLLAPSE_SECTION',
  'SHOW_NUDGE',
  'SHOW_SAVE_RESUME',
  'SHOW_QUALITY_HINT',
  'SHOW_CARD_FIT',
  'SHOW_HELP',
  'SIMPLIFY_FORM',
  'show_help',
  'show_nudge',
  'intervene',
])

async function ensureIndexes(collection) {
  if (indexesCreated) return
  await collection.createIndex({ tenantId: 1, journey: 1, createdAt: -1 })
  await collection.createIndex({ requestId: 1 }, { unique: true })
  await collection.createIndex({ sessionId: 1 })
  await collection.createIndex({ tenantId: 1, createdAt: -1 })
  indexesCreated = true
}

function toNumber(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function computeObservedReward(action, outcome, payload) {
  const completion = outcome === 'completion' ? 1 : 0
  const approvalProxy = Math.max(0, Math.min(1, toNumber(payload?.approval_proxy, completion * 0.5)))
  const activation = Math.max(0, Math.min(1, toNumber(payload?.activation, completion * 0.4)))
  const uxPenaltyByAction = {
    SHOW_TOOLTIP: 0.03,
    MARK_OPTIONAL: 0.02,
    SHOW_NUDGE: 0.05,
    SHOW_CARD_FIT: 0.01,
    NO_ACTION: 0,
    NONE: 0,
  }
  const uxPenalty = uxPenaltyByAction[action] ?? 0
  const reward = 0.35 * completion + 0.2 * approvalProxy + 0.1 * activation - uxPenalty
  return {
    completion,
    approval_proxy: approvalProxy,
    activation,
    ux_penalty: uxPenalty,
    reward: Math.max(-1, Math.min(1, reward)),
  }
}

/**
 * Inserts a decision document into the 'decisions' collection.
 * Stores extended DecisionLogDocument schema with ml, rule, experiment, response nested objects.
 *
 * @param {object} decisionData
 * @param {string} decisionData.requestId
 * @param {string} decisionData.tenantId
 * @param {string} decisionData.journey
 * @param {string} [decisionData.sessionId]
 * @param {object} decisionData.context
 * @param {object} decisionData.ml       - { action, confidence, model_version }
 * @param {object} decisionData.rule     - { ruleId, matched }
 * @param {object} decisionData.experiment - { experimentId, variant }
 * @param {object} decisionData.response - { action, message, confidence, rule_id, experiment_variant, model_version }
 * @returns {object} The inserted document
 */
async function insertDecision(decisionData) {
  const db = getDb()
  const collection = db.collection('decisions')

  await ensureIndexes(collection)

  const scopeValidation = validateScope(decisionData.response?.scope || {})
  if (!scopeValidation.valid) {
    throw new Error(`Invalid decision scope: ${scopeValidation.errors.join('; ')}`)
  }

  const now = new Date()
  const document = {
    requestId: decisionData.requestId,
    tenantId: decisionData.tenantId,
    journey: decisionData.journey,
    sessionId: decisionData.sessionId || null,
    createdAt: now,
    updatedAt: now,
    request: {
      context: decisionData.context,
      phase: decisionData.request?.phase || null,
      decision_type: decisionData.request?.decision_type || null,
    },
    ml: {
      action: decisionData.ml?.action || null,
      confidence: decisionData.ml?.confidence ?? null,
      model_version: decisionData.ml?.model_version || null,
    },
    rule: {
      ruleId: decisionData.rule?.ruleId || null,
      matched: decisionData.rule?.matched || false,
    },
    experiment: {
      experimentId: decisionData.experiment?.experimentId || null,
      variant: decisionData.experiment?.variant || null,
    },
    response: {
      action: decisionData.response?.action || null,
      message: decisionData.response?.message || '',
      confidence: decisionData.response?.confidence ?? null,
      rule_id: decisionData.response?.rule_id || null,
      experiment_variant: decisionData.response?.experiment_variant || null,
      model_version: decisionData.response?.model_version || null,
      scope: decisionData.response?.scope || null,
      metadata: decisionData.response?.metadata || null,
      latency_ms: decisionData.response?.latency_ms ?? null,
    },
    outcome: null,
    outcome_metrics: null,
  }

  await collection.insertOne(document)

  // Emit analytics event for decision made (Req 13.1)
  console.info(JSON.stringify({
    event: 'analytics_decision_made',
    sessionId: document.sessionId,
    tenantId: document.tenantId,
    journey: document.journey,
    finalAction: document.response.action,
    ruleId: document.rule.ruleId,
    experimentVariant: document.experiment.variant,
    confidence: document.ml.confidence,
    timestamp: now.toISOString(),
  }))

  return document
}

/**
 * Updates the outcome for a session's most recent decision document.
 * Called when POST /events receives a completion or drop_off event.
 *
 * @param {string} sessionId
 * @param {string} outcome - 'completion' | 'drop_off'
 */
async function updateOutcome(sessionId, outcome, payload) {
  const db = getDb()
  const collection = db.collection('decisions')

  const now = new Date()
  const docs = await collection.find({ sessionId }).toArray()
  for (const doc of docs) {
    const observed = computeObservedReward(doc?.response?.action || 'NO_ACTION', outcome, payload || {})
    await collection.updateOne(
      { _id: doc._id },
      {
        $set: {
          outcome,
          outcome_metrics: observed,
          updatedAt: now,
        },
      }
    )

    // Action effectiveness log for future ML-first policy training datasets.
    console.info(JSON.stringify({
      event: 'analytics_action_outcome',
      sessionId,
      action: doc?.response?.action || 'NO_ACTION',
      result: outcome,
      reward: observed.reward,
      completion: observed.completion,
      timestamp: now.toISOString(),
    }))
  }

  // Emit analytics event for outcome received (Req 13.2)
  console.info(JSON.stringify({
    event: 'analytics_outcome_received',
    sessionId,
    outcome,
    payload: payload || {},
    timestamp: now.toISOString(),
  }))
}

/**
 * Returns intervention stats for a session used by attention budget gating.
 *
 * @param {string} sessionId
 * @returns {Promise<{interventionsShown:number,lastInterventionAt:Date|null,msSinceLastIntervention:number|null}>}
 */
async function getInterventionStats(sessionId) {
  if (!sessionId) {
    return { interventionsShown: 0, lastInterventionAt: null, msSinceLastIntervention: null }
  }

  const db = getDb()
  const collection = db.collection('decisions')
  await ensureIndexes(collection)

  const actionableActions = Array.from(ACTIONABLE_ACTIONS)
  const match = {
    sessionId,
    'response.action': { $in: actionableActions },
  }

  const [count, lastDoc] = await Promise.all([
    collection.countDocuments(match),
    collection.find(match).sort({ createdAt: -1 }).limit(1).next(),
  ])

  const lastInterventionAt = lastDoc?.createdAt || null
  const msSinceLastIntervention = lastInterventionAt
    ? Math.max(0, Date.now() - new Date(lastInterventionAt).getTime())
    : null

  return {
    interventionsShown: count,
    lastInterventionAt,
    msSinceLastIntervention,
  }
}

// Exported for testing — allows resetting index state between tests
function _resetIndexState() {
  indexesCreated = false
}

module.exports = { insertDecision, updateOutcome, getInterventionStats, _resetIndexState }
