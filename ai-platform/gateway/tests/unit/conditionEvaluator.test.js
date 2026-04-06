'use strict'

const { describe, test, expect } = require('@jest/globals')
const { evaluateCondition, evaluateConditions } = require('../../src/rules/conditionEvaluator')

describe('evaluateCondition', () => {
  const ctx = { time_spent: 5000, keystrokes: 10, backspaces: 3, focus_count: 2, confidence: 0.4 }

  test('gt: returns true when context value > threshold', () => {
    expect(evaluateCondition({ field: 'timeSpent', operator: 'gt', value: 4999 }, ctx)).toBe(true)
  })
  test('gt: returns false when context value == threshold', () => {
    expect(evaluateCondition({ field: 'timeSpent', operator: 'gt', value: 5000 }, ctx)).toBe(false)
  })
  test('lt: returns true when context value < threshold', () => {
    expect(evaluateCondition({ field: 'keystrokes', operator: 'lt', value: 11 }, ctx)).toBe(true)
  })
  test('lt: returns false when context value == threshold', () => {
    expect(evaluateCondition({ field: 'keystrokes', operator: 'lt', value: 10 }, ctx)).toBe(false)
  })
  test('gte: returns true when context value == threshold', () => {
    expect(evaluateCondition({ field: 'timeSpent', operator: 'gte', value: 5000 }, ctx)).toBe(true)
  })
  test('gte: returns true when context value > threshold', () => {
    expect(evaluateCondition({ field: 'timeSpent', operator: 'gte', value: 4000 }, ctx)).toBe(true)
  })
  test('lte: returns true when context value == threshold', () => {
    expect(evaluateCondition({ field: 'keystrokes', operator: 'lte', value: 10 }, ctx)).toBe(true)
  })
  test('lte: returns false when context value > threshold', () => {
    expect(evaluateCondition({ field: 'keystrokes', operator: 'lte', value: 9 }, ctx)).toBe(false)
  })
  test('eq: returns true when context value === threshold', () => {
    expect(evaluateCondition({ field: 'keystrokes', operator: 'eq', value: 10 }, ctx)).toBe(true)
  })
  test('eq: returns false when context value !== threshold', () => {
    expect(evaluateCondition({ field: 'keystrokes', operator: 'eq', value: 0 }, ctx)).toBe(false)
  })
  test('field name mapping: timeSpent → time_spent', () => {
    expect(evaluateCondition({ field: 'timeSpent', operator: 'eq', value: 5000 }, ctx)).toBe(true)
  })
  test('field name mapping: confidence from context', () => {
    expect(evaluateCondition({ field: 'confidence', operator: 'lt', value: 0.5 }, ctx)).toBe(true)
  })
  test('unknown operator returns false and logs warning', () => {
    const spy = jest.spyOn(console, 'warn').mockImplementation(() => {})
    expect(evaluateCondition({ field: 'keystrokes', operator: 'unknown', value: 5 }, ctx)).toBe(false)
    expect(spy).toHaveBeenCalled()
    spy.mockRestore()
  })
  test('edge value 0: eq 0 returns true', () => {
    const zeroCtx = { ...ctx, keystrokes: 0 }
    expect(evaluateCondition({ field: 'keystrokes', operator: 'eq', value: 0 }, zeroCtx)).toBe(true)
  })
  test('negative value: lt 0 returns true for negative context', () => {
    const negCtx = { ...ctx, backspaces: -1 }
    expect(evaluateCondition({ field: 'backspaces', operator: 'lt', value: 0 }, negCtx)).toBe(true)
  })
  test('missing field in context returns false', () => {
    expect(evaluateCondition({ field: 'timeSpent', operator: 'gt', value: 0 }, {})).toBe(false)
  })
})

describe('evaluateConditions', () => {
  const ctx = { time_spent: 5000, keystrokes: 0, backspaces: 0, focus_count: 1, confidence: 0.8 }

  test('all conditions true → returns true', () => {
    const conditions = [
      { field: 'timeSpent', operator: 'gte', value: 5000 },
      { field: 'keystrokes', operator: 'eq', value: 0 },
    ]
    expect(evaluateConditions(conditions, ctx)).toBe(true)
  })

  test('one condition false → returns false (AND semantics)', () => {
    const conditions = [
      { field: 'timeSpent', operator: 'gte', value: 5000 },
      { field: 'keystrokes', operator: 'gt', value: 5 },
    ]
    expect(evaluateConditions(conditions, ctx)).toBe(false)
  })

  test('empty conditions array → returns false', () => {
    expect(evaluateConditions([], ctx)).toBe(false)
  })
})
