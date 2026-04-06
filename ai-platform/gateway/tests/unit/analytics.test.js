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
