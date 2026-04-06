'use strict'

// Feature: ai-decisioning-platform-v2
// Validates: Requirements 1.2, 1.3, 7.1, 7.2, 7.3, 7.4

const path = require('path')
const fs = require('fs')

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
    const tenantPath = path.join(this._basePath, type, `${tenantId}.json`)
    const defaultPath = path.join(this._basePath, type, 'default.json')
    for (const p of [tenantPath, defaultPath]) {
      try {
        const raw = fs.readFileSync(p, 'utf8')
        return JSON.parse(raw)
      } catch {}
    }
    // Built-in fallback
    console.error(JSON.stringify({ level: 'error', event: 'config_load_failed', type, tenantId }))
    return { version: '0.0.0', rules: [], tooltips: {}, experiments: [] }
  }

  _resolvePath(type, tenantId) {
    const p = path.join(this._basePath, type, `${tenantId}.json`)
    return fs.existsSync(p) ? p : path.join(this._basePath, type, 'default.json')
  }
}

const CONFIG_BASE = process.env.CONFIG_BASE_PATH || path.join(__dirname, '../../config')
module.exports = new ConfigLoader(CONFIG_BASE)
