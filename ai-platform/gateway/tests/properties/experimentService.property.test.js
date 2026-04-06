'use strict'

// Feature: ai-decisioning-platform-v2
// Property 5: Experiment variant determinism and validity — Validates: Requirements 3.1, 3.2
// Property 9: Experiment distribution convergence — Validates: Requirements 3.8

const { describe, test, expect } = require('@jest/globals')
const fc = require('fast-check')
const { assignVariant } = require('../../src/services/experimentService')

const EXPERIMENTS = [
  {
    experiment: 'exp-test',
    variants: ['A', 'B'],
    distribution: [60, 40],
  },
]

describe('Property 5: Experiment variant determinism and validity', () => {
  test(
    'same sessionId always returns same variant; variant is always in the variants array',
    () => {
      fc.assert(
        fc.property(
          fc.string({ minLength: 1, maxLength: 50 }),
          (sessionId) => {
            const r1 = assignVariant(EXPERIMENTS, 'exp-test', sessionId)
            const r2 = assignVariant(EXPERIMENTS, 'exp-test', sessionId)
            const r3 = assignVariant(EXPERIMENTS, 'exp-test', sessionId)

            // Determinism
            expect(r1.variant).toBe(r2.variant)
            expect(r2.variant).toBe(r3.variant)

            // Validity
            expect(['A', 'B']).toContain(r1.variant)
          }
        ),
        { numRuns: 200 }
      )
    }
  )
})

describe('Property 9: Experiment distribution convergence', () => {
  test(
    '1000-sample run produces variant-A count within 5 percentage points of configured distribution',
    () => {
      fc.assert(
        fc.property(
          fc.constant(null), // single run
          () => {
            const experiments = [
              { experiment: 'exp-dist', variants: ['A', 'B'], distribution: [60, 40] },
            ]

            let countA = 0
            for (let i = 0; i < 1000; i++) {
              const sessionId = `session-${i}-${Math.random()}`
              const result = assignVariant(experiments, 'exp-dist', sessionId)
              if (result.variant === 'A') countA++
            }

            const ratio = countA / 1000
            // Expected 60%, allow ±5%
            expect(Math.abs(ratio - 0.6)).toBeLessThanOrEqual(0.05)
          }
        ),
        { numRuns: 1 }
      )
    }
  )
})
