'use strict'

// Feature: ai-decisioning-platform-v2
// Validates: Requirements 13.3, 13.4, 13.5

const fp = require('fastify-plugin')
const { getDb } = require('../db/mongo')

async function analyticsRoutes(fastify) {
  fastify.get('/analytics/summary', async (req, reply) => {
    const { tenantId, windowHours = '24' } = req.query

    if (!tenantId) {
      return reply.code(400).send({ error: 'tenantId query parameter is required' })
    }

    const windowMs = parseInt(windowHours, 10) * 60 * 60 * 1000
    const windowStart = new Date(Date.now() - windowMs)

    const db = getDb()
    const collection = db.collection('decisions')

    const pipeline = [
      { $match: { tenantId, createdAt: { $gte: windowStart } } },
      { $sort: { sessionId: 1, createdAt: -1 } },
      { $group: { _id: '$sessionId', outcome: { $first: '$outcome' } } },
      {
        $group: {
          _id: null,
          totalSessions: { $sum: 1 },
          completions: { $sum: { $cond: [{ $eq: ['$outcome', 'completion'] }, 1, 0] } },
          dropOffs: { $sum: { $cond: [{ $eq: ['$outcome', 'drop_off'] }, 1, 0] } },
        },
      },
    ]

    const [agg] = await collection.aggregate(pipeline).toArray()
    const totalSessions = agg?.totalSessions || 0
    const completions = agg?.completions || 0
    const dropOffs = agg?.dropOffs || 0

    return reply.code(200).send({
      tenantId,
      windowHours: parseInt(windowHours, 10),
      totalSessions,
      completions,
      dropOffs,
      conversionRate: totalSessions > 0 ? completions / totalSessions : 0,
      generatedAt: new Date().toISOString(),
    })
  })

  fastify.get('/analytics/uplift', async (req, reply) => {
    const { tenantId, windowHours = '24', decisionType } = req.query

    if (!tenantId) {
      return reply.code(400).send({ error: 'tenantId query parameter is required' })
    }

    const windowMs = parseInt(windowHours, 10) * 60 * 60 * 1000
    const windowStart = new Date(Date.now() - windowMs)

    const db = getDb()
    const collection = db.collection('decisions')
    const decisionTypeFilter = typeof decisionType === 'string' && decisionType.trim().length > 0
      ? decisionType
      : null

    const match = {
      tenantId,
      createdAt: { $gte: windowStart },
      outcome: { $in: ['completion', 'drop_off'] },
    }
    if (decisionTypeFilter) {
      match['request.decision_type'] = decisionTypeFilter
    }

    const pipeline = [
      { $match: match },
      { $sort: { sessionId: 1, createdAt: -1 } },
      {
        $group: {
          _id: '$sessionId',
          outcome: { $first: '$outcome' },
          action: { $first: '$response.action' },
          decisionType: { $first: '$request.decision_type' },
          variant: { $first: '$experiment.variant' },
        },
      },
      {
        $project: {
          _id: 0,
          outcome: 1,
          action: 1,
          decisionType: 1,
          variant: 1,
          cohort: {
            $cond: [{ $eq: ['$action', 'NO_ACTION'] }, 'baseline', 'ai_assisted'],
          },
        },
      },
      {
        $group: {
          _id: '$cohort',
          sessions: { $sum: 1 },
          completions: { $sum: { $cond: [{ $eq: ['$outcome', 'completion'] }, 1, 0] } },
          dropOffs: { $sum: { $cond: [{ $eq: ['$outcome', 'drop_off'] }, 1, 0] } },
        },
      },
    ]

    const rows = await collection.aggregate(pipeline).toArray()
    const empty = { sessions: 0, completions: 0, dropOffs: 0, conversionRate: 0 }
    const baselineRow = rows.find((r) => r._id === 'baseline') || empty
    const assistedRow = rows.find((r) => r._id === 'ai_assisted') || empty

    const baseline = {
      sessions: baselineRow.sessions || 0,
      completions: baselineRow.completions || 0,
      dropOffs: baselineRow.dropOffs || 0,
      conversionRate: (baselineRow.sessions || 0) > 0
        ? (baselineRow.completions || 0) / baselineRow.sessions
        : 0,
    }
    const assisted = {
      sessions: assistedRow.sessions || 0,
      completions: assistedRow.completions || 0,
      dropOffs: assistedRow.dropOffs || 0,
      conversionRate: (assistedRow.sessions || 0) > 0
        ? (assistedRow.completions || 0) / assistedRow.sessions
        : 0,
    }

    const absoluteLift = assisted.conversionRate - baseline.conversionRate
    const relativeLift = baseline.conversionRate > 0
      ? absoluteLift / baseline.conversionRate
      : null

    return reply.code(200).send({
      tenantId,
      windowHours: parseInt(windowHours, 10),
      decisionType: decisionTypeFilter,
      baseline,
      assisted,
      uplift: {
        absolute: absoluteLift,
        relative: relativeLift,
      },
      generatedAt: new Date().toISOString(),
    })
  })
}

module.exports = fp(analyticsRoutes, { name: 'analyticsRoutes' })
