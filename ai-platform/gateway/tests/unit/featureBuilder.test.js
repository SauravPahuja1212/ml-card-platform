'use strict'

const { describe, test, expect } = require('@jest/globals')
const { buildFeatures } = require('../../src/pipeline/featureBuilder')

describe('buildFeatures', () => {
  test('returns feature version + deterministic feature set', () => {
    const ctx = { time_spent: 1000, keystrokes: 5, backspaces: 2, focus_count: 3 }
    const { features, featureNames, featureVersion, featureMap, validation } = buildFeatures(ctx)
    expect(featureVersion).toBe('fb_v2')
    expect(featureNames).toContain('hesitation_score')
    expect(featureNames).toContain('typing_speed')
    expect(featureNames).toContain('focus_switch_rate')
    expect(featureNames).toContain('stability_score')
    expect(featureMap.time_spent).toBe(1000)
    expect(featureMap.keystrokes).toBe(5)
    expect(validation.valid).toBe(true)
    expect(features).toHaveLength(featureNames.length)
  })

  test('merges fraudSignals when present', () => {
    const ctx = { time_spent: 500, keystrokes: 3, backspaces: 1, focus_count: 2 }
    const fraudSignals = { vpn_detected: 1, device_age_days: 30 }
    const { features, featureNames, featureMap } = buildFeatures(ctx, fraudSignals)
    expect(featureNames).toContain('vpn_detected')
    expect(featureNames).toContain('device_age_days')
    expect(featureMap.vpn_detected).toBe(1)
    expect(featureMap.device_age_days).toBe(30)
    expect(features).toHaveLength(featureNames.length)
  })

  test('defaults missing context fields to 0', () => {
    const { featureMap } = buildFeatures({})
    expect(featureMap.time_spent).toBe(0)
    expect(featureMap.keystrokes).toBe(0)
    expect(featureMap.backspaces).toBe(0)
    expect(featureMap.focus_count).toBe(0)
  })

  test('field type inference is deterministic from scope', () => {
    const ctx = { time_spent: 100, keystrokes: 2, backspaces: 0, focus_count: 1 }
    const { featureMap } = buildFeatures(ctx, undefined, { type: 'FIELD', field: 'email' })
    expect(featureMap.field_type_code).toBe(1)
  })
})
