'use strict'

const { describe, test, expect } = require('@jest/globals')
const { validateExperimentConfig, assignVariant, fnv1a32 } = require('../../src/services/experimentService')

const EXPERIMENTS = [
  {
    experiment: 'exp-simplify-form',
    variants: ['control', 'simplified'],
    distribution: [50, 50],
  },
  {
    experiment: 'exp-tooltip-tone',
    variants: ['formal', 'friendly'],
    distribution: [60, 40],
  },
]

describe('validateExperimentConfig', () => {
  test('valid config returns { valid: true }', () => {
    const result = validateExperimentConfig({ experiments: EXPERIMENTS })
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  test('distribution not summing to 100 returns invalid', () => {
    const result = validateExperimentConfig({
      experiments: [{ experiment: 'bad', variants: ['A', 'B'], distribution: [60, 30] }],
    })
    expect(result.valid).toBe(false)
    expect(result.errors[0]).toContain('distribution must sum to 100')
  })

  test('missing experiments array returns invalid', () => {
    const result = validateExperimentConfig({})
    expect(result.valid).toBe(false)
  })
})

describe('assignVariant', () => {
  test('returns a variant from the variants array', () => {
    const result = assignVariant(EXPERIMENTS, 'exp-simplify-form', 'session-abc')
    expect(['control', 'simplified']).toContain(result.variant)
    expect(result.experimentId).toBe('exp-simplify-form')
  })

  test('same sessionId always returns same variant (deterministic)', () => {
    const r1 = assignVariant(EXPERIMENTS, 'exp-simplify-form', 'session-xyz')
    const r2 = assignVariant(EXPERIMENTS, 'exp-simplify-form', 'session-xyz')
    expect(r1.variant).toBe(r2.variant)
  })

  test('unknown experimentId logs warning and returns null variant', () => {
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    const result = assignVariant(EXPERIMENTS, 'nonexistent-exp', 'session-abc')
    expect(result.variant).toBeNull()
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })

  test('multiple concurrent experiments work independently', () => {
    const r1 = assignVariant(EXPERIMENTS, 'exp-simplify-form', 'session-1')
    const r2 = assignVariant(EXPERIMENTS, 'exp-tooltip-tone', 'session-1')
    expect(['control', 'simplified']).toContain(r1.variant)
    expect(['formal', 'friendly']).toContain(r2.variant)
  })
})

describe('fnv1a32', () => {
  test('returns a number', () => {
    expect(typeof fnv1a32('test')).toBe('number')
  })

  test('same input always returns same hash', () => {
    expect(fnv1a32('hello')).toBe(fnv1a32('hello'))
  })

  test('different inputs return different hashes (usually)', () => {
    expect(fnv1a32('abc')).not.toBe(fnv1a32('xyz'))
  })
})
