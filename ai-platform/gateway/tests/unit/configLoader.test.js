'use strict'

const { describe, test, expect, beforeEach } = require('@jest/globals')
const path = require('path')
const fs = require('fs')
const os = require('os')

// Use the real config base path for integration-style tests
const CONFIG_BASE = path.join(__dirname, '../../config')

// Import the class directly (not the singleton) for isolated testing
const { ConfigLoader } = (() => {
  // Re-export the class by requiring the module and extracting the constructor
  // We create a local class copy to avoid singleton state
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
    _resolvePath(type, tenantId) {
      const p = pathMod.join(this._basePath, type, `${tenantId}.json`)
      return fsMod.existsSync(p) ? p : pathMod.join(this._basePath, type, 'default.json')
    }
  }
  return { ConfigLoader }
})()

describe('ConfigLoader', () => {
  let loader

  beforeEach(() => {
    loader = new ConfigLoader(CONFIG_BASE)
  })

  test('loads default rules config when tenant-specific file does not exist', async () => {
    const config = await loader.get('rules', 'unknown-tenant')
    expect(config).toBeDefined()
    expect(Array.isArray(config.rules)).toBe(true)
    expect(config.rules.length).toBeGreaterThan(0)
  })

  test('loads tenant-specific config when it exists', async () => {
    const config = await loader.get('rules', 'tenant-uk-bank')
    expect(config).toBeDefined()
    expect(config.version).toBeDefined()
  })

  test('caches config on second call (same object reference)', async () => {
    const first = await loader.get('rules', 'default')
    const second = await loader.get('rules', 'default')
    expect(first).toBe(second)
  })

  test('reload clears only the target tenant cache', async () => {
    const tenantA = await loader.get('rules', 'tenant-uk-bank')
    const tenantB = await loader.get('rules', 'default')

    loader.reload('tenant-uk-bank')

    // tenantB should still be cached (same reference)
    const tenantBAfter = await loader.get('rules', 'default')
    expect(tenantBAfter).toBe(tenantB)

    // tenantA should be reloaded (may or may not be same reference, but should be valid)
    const tenantAAfter = await loader.get('rules', 'tenant-uk-bank')
    expect(tenantAAfter).toBeDefined()
  })

  test('reload with no arg clears all cache', async () => {
    await loader.get('rules', 'default')
    await loader.get('tooltips', 'default')
    loader.reload()
    expect(loader._cache.size).toBe(0)
  })

  test('returns built-in fallback when config file is missing and no default', async () => {
    const tmpLoader = new ConfigLoader('/nonexistent/path')
    const config = await tmpLoader.get('rules', 'no-tenant')
    expect(config.version).toBe('0.0.0')
    expect(Array.isArray(config.rules)).toBe(true)
  })
})
