'use strict'

const { describe, test, expect } = require('@jest/globals')
const { validateRuleConfig, evaluateRules } = require('../../src/rules/ruleEngine')

const RULES = [
  {
    id: 'near-drop-off',
    priority: 100,
    tenantId: '*',
    journey: '*',
    conditions: [
      { field: 'timeSpent', operator: 'gte', value: 5000 },
      { field: 'keystrokes', operator: 'eq', value: 0 },
    ],
    action: 'show_help',
    metadata: { tooltipKey: 'income-stalled', level: 'high' },
  },
  {
    id: 'error-prone',
    priority: 90,
    tenantId: '*',
    journey: '*',
    conditions: [
      { field: 'keystrokes', operator: 'gte', value: 8 },
      { field: 'backspaces', operator: 'gte', value: 4 },
    ],
    action: 'intervene',
    metadata: { tooltipKey: 'income-errors', experimentId: 'exp-simplify-form', level: 'moderate' },
  },
  {
    id: 'low-confidence-fallback',
    priority: 10,
    tenantId: '*',
    journey: '*',
    conditions: [{ field: 'confidence', operator: 'lt', value: 0.5 }],
    action: 'show_help',
    metadata: { tooltipKey: 'generic-help', level: 'mild' },
  },
]

describe('validateRuleConfig', () => {
  test('valid config returns { valid: true, errors: [] }', () => {
    const result = validateRuleConfig({ version: '1.0.0', rules: RULES })
    expect(result.valid).toBe(true)
    expect(result.errors).toHaveLength(0)
  })

  test('missing rules array returns invalid', () => {
    const result = validateRuleConfig({ version: '1.0.0' })
    expect(result.valid).toBe(false)
    expect(result.errors.length).toBeGreaterThan(0)
  })

  test('rule missing id returns invalid', () => {
    const result = validateRuleConfig({
      version: '1.0.0',
      rules: [{ priority: 10, tenantId: '*', journey: '*', conditions: [], action: 'show_help' }],
    })
    expect(result.valid).toBe(false)
  })
})

describe('evaluateRules', () => {
  test('near-drop-off rule matches when time_spent >= 5000 and keystrokes == 0', () => {
    const ctx = { time_spent: 6000, keystrokes: 0, backspaces: 0, focus_count: 1 }
    const result = evaluateRules(RULES, 'tenant-1', 'credit-card', ctx, { confidence: 0.8 })
    expect(result.matched).toBe(true)
    expect(result.rule_id).toBe('near-drop-off')
    expect(result.action).toBe('show_help')
  })

  test('error-prone rule matches when keystrokes >= 8 and backspaces >= 4', () => {
    const ctx = { time_spent: 1000, keystrokes: 10, backspaces: 5, focus_count: 1 }
    const result = evaluateRules(RULES, 'tenant-1', 'credit-card', ctx, { confidence: 0.8 })
    expect(result.matched).toBe(true)
    expect(result.rule_id).toBe('error-prone')
    expect(result.action).toBe('intervene')
  })

  test('priority: near-drop-off (100) wins over error-prone (90) when both match', () => {
    // Both near-drop-off and error-prone conditions met
    const ctx = { time_spent: 6000, keystrokes: 0, backspaces: 5, focus_count: 1 }
    const result = evaluateRules(RULES, 'tenant-1', 'credit-card', ctx, { confidence: 0.8 })
    expect(result.rule_id).toBe('near-drop-off')
  })

  test('no match returns { matched: false, action: null, rule_id: null }', () => {
    const ctx = { time_spent: 100, keystrokes: 3, backspaces: 0, focus_count: 1 }
    const result = evaluateRules(RULES, 'tenant-1', 'credit-card', ctx, { confidence: 0.9 })
    expect(result.matched).toBe(false)
    expect(result.action).toBeNull()
    expect(result.rule_id).toBeNull()
  })

  test('wildcard tenantId matches any tenant', () => {
    const ctx = { time_spent: 6000, keystrokes: 0, backspaces: 0, focus_count: 1 }
    const result = evaluateRules(RULES, 'any-tenant', 'any-journey', ctx, { confidence: 0.8 })
    expect(result.matched).toBe(true)
  })

  test('tenant-specific rule only matches that tenant', () => {
    const tenantRules = [
      {
        id: 'tenant-specific',
        priority: 200,
        tenantId: 'tenant-uk-bank',
        journey: '*',
        conditions: [{ field: 'timeSpent', operator: 'gte', value: 1 }],
        action: 'show_nudge',
        metadata: {},
      },
    ]
    const ctx = { time_spent: 100, keystrokes: 1, backspaces: 0, focus_count: 1 }
    const matchResult = evaluateRules(tenantRules, 'tenant-uk-bank', 'journey', ctx, { confidence: 0.9 })
    expect(matchResult.matched).toBe(true)
    const noMatchResult = evaluateRules(tenantRules, 'other-tenant', 'journey', ctx, { confidence: 0.9 })
    expect(noMatchResult.matched).toBe(false)
  })

  test('low-confidence-fallback uses mlResult.confidence', () => {
    const ctx = { time_spent: 100, keystrokes: 3, backspaces: 0, focus_count: 1 }
    const result = evaluateRules(RULES, 'tenant-1', 'credit-card', ctx, { confidence: 0.3 })
    expect(result.matched).toBe(true)
    expect(result.rule_id).toBe('low-confidence-fallback')
  })

  test('empty rules array returns no match', () => {
    const ctx = { time_spent: 6000, keystrokes: 0, backspaces: 0, focus_count: 1 }
    const result = evaluateRules([], 'tenant-1', 'credit-card', ctx, { confidence: 0.8 })
    expect(result.matched).toBe(false)
  })
})
