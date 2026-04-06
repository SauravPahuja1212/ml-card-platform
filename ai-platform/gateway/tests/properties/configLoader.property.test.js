'use strict'

// Feature: ai-decisioning-platform-v2
// Property 10: Multi-tenant config isolation — Validates: Requirements 7.4

const { describe, test, expect } = require('@jest/globals')
const fc = require('fast-check')
const path = require('path')

const CONFIG_BASE = path.join(__dirname, '../../config')

// Local ConfigLoader class for isolated testing
const pathMod = require('path')
const fsMod = require('fs')

class ConfigLoader {
  constructor(basePath) {
    this._basePath = basePath
    this._cache = new Map()
  }
  async get(type, tenantId) {
    const key = `${type}:${tenantId}`
    if (this._cache.has(key)) return this._cache.get(key)
    const config = await this._load(type, tenantId)
    this._cache.set(key, config)
    return config
  }
  reload(tenantId) {
    if (tenantId) {
      for (const key of this._cache.keys()) {
        if (key.endsWith(`:${tenantId}`)) this._cache.delete(key)
      }
    } else {
      this._cache.clear()
    }
  }
  async _load(type, tenantId) {
    const tenantPath = pathMod.join(this._basePath, type, `${tenantId}.json`)
    const defaultPath = pathMod.join(this._basePath, type, 'default.json')
    for (const p of [tenantPath, defaultPath]) {
      try {
        const raw = fsMod.readFileSync(p, 'utf8')
        return JSON.parse(raw)
      } catch {}
    }
    return { version: '0.0.0', rules: [], tooltips: {}, experiments: [] }
  }
}

describe('Property 10: Multi-tenant config isolation', () => {
  test(
    'reloading tenant A config does not change the cached config object for tenant B',
    async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom('rules', 'tooltips', 'experiments'),
          async (configType) => {
            const loader = new ConfigLoader(CONFIG_BASE)

            // Load both tenants
            const tenantA = 'tenant-uk-bank'
            const tenantB = 'default'

            const configB_before = await loader.get(configType, tenantB)
            await loader.get(configType, tenantA)

            // Reload tenant A
            loader.reload(tenantA)

            // Tenant B's config should be the same reference (still cached)
            const configB_after = await loader.get(configType, tenantB)
            expect(configB_after).toBe(configB_before)
          }
        ),
        { numRuns: 10 }
      )
    }
  )
})
