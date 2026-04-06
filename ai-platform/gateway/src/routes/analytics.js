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
}

module.exports = fp(analyticsRoutes, { name: 'analyticsRoutes' })
