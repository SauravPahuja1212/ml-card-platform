'use strict'

const { describe, test, expect, beforeAll, afterAll, beforeEach } = require('@jest/globals')
const { MongoMemoryServer } = require('mongodb-memory-server')
const { MongoClient } = require('mongodb')

// Set env vars before any module requiring config.js is loaded
process.env.PORT = '3008'
process.env.AI_SERVICE_URL = 'http://localhost:8000'
process.env.LOG_LEVEL = 'silent'
process.env.NODE_ENV = 'test'
process.env.TENANT_AUTH_SECRET = 'test-secret-key'

let mongod
let mongoClient
let mongoUri

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  mongoUri = mongod.getUri()

  process.env.MONGODB_URI = mongoUri + 'ai-platform-ds-test'

  mongoClient = new MongoClient(mongoUri)
  await mongoClient.connect()
})

afterAll(async () => {
  await mongoClient.close()
  await mongod.stop()
  jest.resetModules()
})

beforeEach(() => {
  jest.resetModules()
})

const DECISION_DATA = {
  requestId: 'req-test-001',
  tenantId: 'tenant-1',
  journey: 'credit-card',
  sessionId: 'sess-001',
  context: { time_spent: 1000, keystrokes: 5, backspaces: 1, focus_count: 2 },
  ml: { action: 'NO_ACTION', confidence: 0.85, model_version: 'v1' },
  rule: { ruleId: null, matched: false },
  experiment: { experimentId: null, variant: null },
  response: {
    action: 'NO_ACTION',
    message: 'ok',
    confidence: 0.85,
    rule_id: null,
    experiment_variant: null,
    model_version: 'v1',
    scope: { type: 'FIELD', field: 'annualIncome', section: 'employment' },
  },
}

describe('decisionService.insertDecision', () => {
  test('persists extended fields including ml, rule, experiment, response', async () => {
    const { connectDb, closeDb } = require('../../src/db/mongo')
    const { insertDecision, _resetIndexState } = require('../../src/services/decisionService')
    _resetIndexState()
    await connectDb()

    const doc = await insertDecision(DECISION_DATA)

    expect(doc.ml.action).toBe('NO_ACTION')
    expect(doc.ml.confidence).toBe(0.85)
    expect(doc.rule.matched).toBe(false)
    expect(doc.experiment.variant).toBeNull()
    expect(doc.response.rule_id).toBeNull()
    expect(doc.outcome).toBeNull()
    expect(doc.outcome_metrics).toBeNull()
    expect(doc.createdAt).toBeInstanceOf(Date)
    expect(doc.updatedAt).toBeInstanceOf(Date)

    await closeDb()
  })

  test('persists rule_id and experiment_variant when matched', async () => {
    const { connectDb, closeDb } = require('../../src/db/mongo')
    const { insertDecision, _resetIndexState } = require('../../src/services/decisionService')
    _resetIndexState()
    await connectDb()

    const data = {
      ...DECISION_DATA,
      requestId: 'req-test-002',
      rule: { ruleId: 'near-drop-off', matched: true },
      experiment: { experimentId: 'exp-simplify-form', variant: 'control' },
      response: { ...DECISION_DATA.response, rule_id: 'near-drop-off', experiment_variant: 'control' },
    }

    const doc = await insertDecision(data)
    expect(doc.rule.ruleId).toBe('near-drop-off')
    expect(doc.experiment.variant).toBe('control')
    expect(doc.response.rule_id).toBe('near-drop-off')

    await closeDb()
  })
})

describe('decisionService.updateOutcome', () => {
  test('sets outcome and reward fields on matching sessionId documents', async () => {
    const { connectDb, closeDb } = require('../../src/db/mongo')
    const { insertDecision, updateOutcome, _resetIndexState } = require('../../src/services/decisionService')
    _resetIndexState()
    await connectDb()

    const data = { ...DECISION_DATA, requestId: 'req-test-003', sessionId: 'sess-outcome-test' }
    await insertDecision(data)
    await updateOutcome('sess-outcome-test', 'completion', { approval_proxy: 0.8, activation: 0.7 })

    const db = mongoClient.db('ai-platform-ds-test')
    const stored = await db.collection('decisions').findOne({ sessionId: 'sess-outcome-test' })
    expect(stored.outcome).toBe('completion')
    expect(typeof stored.outcome_metrics?.reward).toBe('number')
    expect(stored.outcome_metrics.completion).toBe(1)

    await closeDb()
  })
})
