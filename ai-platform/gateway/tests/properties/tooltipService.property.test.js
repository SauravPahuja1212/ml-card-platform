'use strict'

// Feature: ai-decisioning-platform-v2
// Property 6: Tooltip resolution completeness — Validates: Requirements 2.2, 2.4, 2.8

const { describe, test, expect } = require('@jest/globals')
const fc = require('fast-check')
const { createTooltipService } = require('../../src/services/tooltipService')
const path = require('path')
const fs = require('fs')

const CONFIG_PATH = path.join(__dirname, '../../config/tooltips/default.json')
const tooltipConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'))

const tooltipKeys = Object.keys(tooltipConfig.tooltips)
const markets = ['US', 'IN', 'UK', 'default']
const levels = ['mild', 'moderate', 'high']

describe('Property 6: Tooltip resolution completeness', () => {
  test(
    'for any existing (tooltipKey, market, level) triple, resolve returns a non-empty string',
    () => {
      const svc = createTooltipService({ config: tooltipConfig })

      fc.assert(
        fc.property(
          fc.constantFrom(...tooltipKeys),
          fc.constantFrom(...markets),
          fc.constantFrom(...levels),
          (tooltipKey, market, level) => {
            // Only test combinations where the market entry exists
            const entry = tooltipConfig.tooltips[tooltipKey]
            const marketEntry = entry[market] || entry['default']
            if (!marketEntry) return // skip if no entry for this market

            const result = svc.resolve(tooltipKey, market, level)
            expect(typeof result).toBe('string')
            expect(result.length).toBeGreaterThan(0)
          }
        ),
        { numRuns: 200 }
      )
    }
  )
})
