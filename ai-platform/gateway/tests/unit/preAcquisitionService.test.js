'use strict'

const { describe, test, expect } = require('@jest/globals')
const {
  evaluateAbandonment,
  evaluateQualityGuidance,
} = require('../../src/services/preAcquisitionService')

describe('preAcquisitionService.evaluateAbandonment', () => {
  test('blocks save/resume in early step even with high raw risk', () => {
    const result = evaluateAbandonment({
      time_spent: 26000,
      keystrokes: 0,
      backspaces: 12,
      focus_count: 6,
      errors: 3,
      step_index: 1,
      progress_ratio: 0.0,
      session_age_ms: 5000,
      fields_touched: 1,
    })

    expect(result.action).toBe('NO_ACTION')
    expect(result.metadata.policy).toBe('early_stage_suppression')
  })

  test('returns save/resume only when late-stage policy gates are satisfied', () => {
    const result = evaluateAbandonment({
      time_spent: 28000,
      keystrokes: 3,
      backspaces: 12,
      focus_count: 6,
      errors: 4,
      step_index: 3,
      progress_ratio: 0.66,
      session_age_ms: 30000,
      fields_touched: 4,
    })

    expect(result.action).toBe('SHOW_SAVE_RESUME')
    expect(result.metadata.policy).toBe('save_resume')
  })
})

describe('preAcquisitionService.evaluateQualityGuidance', () => {
  test('returns early quality hint for friction patterns with minimum interaction', () => {
    const result = evaluateQualityGuidance({
      keystrokes: 8,
      backspaces: 6,
      errors: 2,
      progress_ratio: 0.0,
      session_age_ms: 6000,
    })

    expect(result.action).toBe('SHOW_QUALITY_HINT')
    expect(result.metadata.policy).toBe('hint')
  })

  test('blocks quality hint when keystrokes are below minimum policy', () => {
    const result = evaluateQualityGuidance({
      keystrokes: 1,
      backspaces: 1,
      errors: 2,
      progress_ratio: 0.0,
      session_age_ms: 6000,
    })

    expect(result.action).toBe('NO_ACTION')
    expect(result.metadata.policy).toBe('blocked_or_low_quality_risk')
  })
})
