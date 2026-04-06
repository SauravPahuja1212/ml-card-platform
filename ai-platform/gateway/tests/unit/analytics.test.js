'use strict'

const { describe, test, expect, beforeAll, afterAll, beforeEach } = require('@jest/globals')
const { MongoMemoryServer } = require('mongodb-memory-server')
const { MongoClient } = require('mongodb')

let mongod
let mongoClient

beforeAll(async () => {
  mongod = await MongoMemoryServer.create()
  const uri = mongod.getUri()

  process.env.PORT = '3007'
  process.env.MONGODB_URI = uri + 'ai-platform-analytics-test'
  process.env.AI_SERVICE_URL = 'http://localhost:8000'
  process.env.LOG_LEVEL = 'silent'
  process.env.NODE_ENV = 'test'
  process.env.TENANT_AUTH_SECRET = 'test-secret-key'

  mongoClient = new MongoClient(uri)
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

describe('GET /analytics/summary', () => {
  test('missing tenantId returns 400', async () => {
    jest.mock('../../src/services/decisionService', () => ({
      insertDecision: jest.fn().mockResolvedValue({}),
      updateOutcome: jest.fn().mockResolvedValue({}),
      _resetIndexState: jest.fn(),
    }))

    const { connectDb, closeDb } = require('../../src/db/mongo')
    const { buildServer } = require('../../src/server')
    const app = buildServer()
    await connectDb()
    await app.ready()

    const res = await app.inject({
      method: 'GET',
      url: '/analytics/summary',
      headers: { 'x-tenant-id': 'tenant-1', 'x-api-key': 'test-secret-key' },
    })

    expect(res.statusCode).toBe(400)
    const body = JSON.parse(res.body)
    expect(body.error).toContain('tenantId')

    await app.close()
    await closeDb()
  })

  test('returns summary with zeros when no data exists', async () => {
    jest.mock('../../src/services/decisionService', () => ({
      insertDecision: jest.fn().mockResolvedValue({}),
      updateOutcome: jest.fn().mockResolvedValue({}),
      _resetIndexState: jest.fn(),
    }))

    const { connectDb, closeDb } = require('../../src/db/mongo')
    const { buildServer } = require('../../src/server')
    const app = buildServer()
    await connectDb()
    await app.ready()

    const res = await app.inject({
      method: 'GET',
      url: '/analytics/summary?tenantId=no-data-tenant',
      headers: { 'x-tenant-id': 'no-data-tenant', 'x-api-key': 'test-secret-key' },
    })

    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.tenantId).toBe('no-data-tenant')
    expect(body.totalSessions).toBe(0)
    expect(body.completions).toBe(0)
    expect(body.dropOffs).toBe(0)
    expect(body.conversionRate).toBe(0)

    await app.close()
    await closeDb()
  })
})

describe('GET /analytics/uplift', () => {
  test('missing tenantId returns 400', async () => {
    jest.mock('../../src/services/decisionService', () => ({
      insertDecision: jest.fn().mockResolvedValue({}),
      updateOutcome: jest.fn().mockResolvedValue({}),
      _resetIndexState: jest.fn(),
    }))

    const { connectDb, closeDb } = require('../../src/db/mongo')
    const { buildServer } = require('../../src/server')
    const app = buildServer()
    await connectDb()
    await app.ready()

    const res = await app.inject({
      method: 'GET',
      url: '/analytics/uplift',
      headers: { 'x-tenant-id': 'tenant-1', 'x-api-key': 'test-secret-key' },
    })

    expect(res.statusCode).toBe(400)
    const body = JSON.parse(res.body)
    expect(body.error).toContain('tenantId')

    await app.close()
    await closeDb()
  })

  test('returns baseline vs assisted uplift snapshot', async () => {
    const db = mongoClient.db('ai-platform-analytics-test')
    const decisions = db.collection('decisions')
    await decisions.deleteMany({})

    const now = new Date()
    await decisions.insertMany([
      {
        requestId: 'r1',
        tenantId: 'tenant-uk',
        journey: 'card-application',
        sessionId: 's-1',
        createdAt: now,
        request: { decision_type: 'auto' },
        response: { action: 'NO_ACTION' },
        experiment: { variant: 'control' },
        outcome: 'completion',
      },
      {
        requestId: 'r2',
        tenantId: 'tenant-uk',
        journey: 'card-application',
        sessionId: 's-2',
        createdAt: now,
        request: { decision_type: 'auto' },
        response: { action: 'SHOW_NUDGE' },
        experiment: { variant: 'assist' },
        outcome: 'completion',
      },
      {
        requestId: 'r3',
        tenantId: 'tenant-uk',
        journey: 'card-application',
        sessionId: 's-3',
        createdAt: now,
        request: { decision_type: 'auto' },
        response: { action: 'SHOW_TOOLTIP' },
        experiment: { variant: 'assist' },
        outcome: 'drop_off',
      },
    ])

    jest.mock('../../src/services/decisionService', () => ({
      insertDecision: jest.fn().mockResolvedValue({}),
      updateOutcome: jest.fn().mockResolvedValue({}),
      _resetIndexState: jest.fn(),
    }))

    const { connectDb, closeDb } = require('../../src/db/mongo')
    const { buildServer } = require('../../src/server')
    const app = buildServer()
    await connectDb()
    await app.ready()

    const res = await app.inject({
      method: 'GET',
      url: '/analytics/uplift?tenantId=tenant-uk&windowHours=24&decisionType=auto',
      headers: { 'x-tenant-id': 'tenant-uk', 'x-api-key': 'test-secret-key' },
    })

    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.baseline.sessions).toBe(1)
    expect(body.assisted.sessions).toBe(2)
    expect(body.baseline.conversionRate).toBe(1)
    expect(body.assisted.conversionRate).toBe(0.5)
    expect(body.uplift.absolute).toBeCloseTo(-0.5, 5)

    await app.close()
    await closeDb()
  })
})
