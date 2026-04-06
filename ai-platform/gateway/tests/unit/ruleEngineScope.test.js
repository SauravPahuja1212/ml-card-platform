'use strict'

const { evaluateRules } = require('../../src/rules/ruleEngine')

// Shared rule set covering all four scope types
const RULES = [
  {
    id: 'income-field-rule',
    priority: 100,
    tenantId: '*',
    journey: '*',
    scope: { type: 'FIELD', field: 'annualIncome', section: 'employment' },
    conditions: [{ field: 'timeSpent', operator: 'gte', value: 5000 }],
    action: 'show_help',
    metadata: { tooltipKey: 'income-stalled' },
  },
  {
    id: 'employment-section-rule',
    priority: 90,
    tenantId: '*',
    journey: '*',
    scope: { type: 'SECTION', section: 'employment' },
    conditions: [{ field: 'keystrokes', operator: 'gte', value: 8 }, { field: 'backspaces', operator: 'gte', value: 4 }],
    action: 'intervene',
    metadata: { tooltipKey: 'income-errors' },
  },
  {
    id: 'page-rule',
    priority: 70,
    tenantId: '*',
    journey: '*',
    scope: { type: 'PAGE', page: 'step-2' },
    conditions: [{ field: 'focus_count', operator: 'gte', value: 3 }],
    action: 'show_nudge',
    metadata: {},
  },
  {
    id: 'global-rule',
    priority: 10,
    tenantId: '*',
    journey: '*',
    scope: { type: 'GLOBAL' },
    conditions: [{ field: 'confidence', operator: 'lt', value: 0.5 }],
    action: 'show_help',
    metadata: { tooltipKey: 'generic-help' },
  },
]

const ML = { action: 'continue', confidence: 0.9 }
const JOURNEY = 'credit-card-application'
const TENANT = 'tenant-us'

// Context that satisfies income-field-rule conditions
const INCOME_CONTEXT = { time_spent: 6000, keystrokes: 0, backspaces: 0, focus_count: 1 }
// Context that satisfies employment-section-rule conditions
const ERROR_CONTEXT  = { time_spent: 3000, keystrokes: 10, backspaces: 5, focus_count: 2 }
// Context that satisfies page-rule conditions
const PAGE_CONTEXT   = { time_spent: 1000, keystrokes: 2, backspaces: 0, focus_count: 4 }

describe('Rule Engine — Scope Isolation', () => {

  // ── FIELD scope ────────────────────────────────────────────────────────────

  test('income rule fires on annualIncome field', () => {
    const scope = { type: 'FIELD', field: 'annualIncome', section: 'employment' }
    const result = evaluateRules(RULES, TENANT, JOURNEY, INCOME_CONTEXT, ML, scope)
    expect(result.matched).toBe(true)
    expect(result.rule_id).toBe('income-field-rule')
  })

  test('income rule does NOT fire on email field', () => {
    const scope = { type: 'FIELD', field: 'email', section: 'personal' }
    const result = evaluateRules(RULES, TENANT, JOURNEY, INCOME_CONTEXT, ML, scope)
    // income-field-rule is scoped to annualIncome — must not match
    expect(result.rule_id).not.toBe('income-field-rule')
  })

  test('income rule does NOT fire on firstName field', () => {
    const scope = { type: 'FIELD', field: 'firstName', section: 'personal' }
    const result = evaluateRules(RULES, TENANT, JOURNEY, INCOME_CONTEXT, ML, scope)
    expect(result.rule_id).not.toBe('income-field-rule')
  })

  // ── SECTION scope ──────────────────────────────────────────────────────────

  test('section rule fires when request is in employment section', () => {
    const scope = { type: 'FIELD', field: 'employerName', section: 'employment' }
    const result = evaluateRules(RULES, TENANT, JOURNEY, ERROR_CONTEXT, ML, scope)
    expect(result.matched).toBe(true)
    expect(result.rule_id).toBe('employment-section-rule')
  })

  test('section rule does NOT fire when request is in personal section', () => {
    const scope = { type: 'FIELD', field: 'email', section: 'personal' }
    const result = evaluateRules(RULES, TENANT, JOURNEY, ERROR_CONTEXT, ML, scope)
    expect(result.rule_id).not.toBe('employment-section-rule')
  })

  test('section rule does NOT affect identity section', () => {
    const scope = { type: 'FIELD', field: 'identityNumber', section: 'identity' }
    const result = evaluateRules(RULES, TENANT, JOURNEY, ERROR_CONTEXT, ML, scope)
    expect(result.rule_id).not.toBe('employment-section-rule')
  })

  // ── PAGE scope ─────────────────────────────────────────────────────────────

  test('page rule fires on correct page', () => {
    const scope = { type: 'FIELD', field: 'annualIncome', section: 'employment', page: 'step-2' }
    const result = evaluateRules(RULES, TENANT, JOURNEY, PAGE_CONTEXT, ML, scope)
    expect(result.matched).toBe(true)
    expect(result.rule_id).toBe('page-rule')
  })

  test('page rule does NOT trigger field-level UI on wrong page', () => {
    const scope = { type: 'FIELD', field: 'firstName', section: 'personal', page: 'step-1' }
    const result = evaluateRules(RULES, TENANT, JOURNEY, PAGE_CONTEXT, ML, scope)
    expect(result.rule_id).not.toBe('page-rule')
  })

  // ── GLOBAL scope ───────────────────────────────────────────────────────────

  test('global rule applies on any field', () => {
    const lowConfML = { action: 'continue', confidence: 0.3 }
    const ctx = { time_spent: 100, keystrokes: 1, backspaces: 0, focus_count: 1 }

    for (const field of ['email', 'annualIncome', 'identityNumber', 'firstName']) {
      const scope = { type: 'FIELD', field, section: 'any' }
      const result = evaluateRules(RULES, TENANT, JOURNEY, ctx, lowConfML, scope)
      expect(result.rule_id).toBe('global-rule')
    }
  })

  test('global rule applies with no request scope', () => {
    const lowConfML = { action: 'continue', confidence: 0.3 }
    const ctx = { time_spent: 100, keystrokes: 1, backspaces: 0, focus_count: 1 }
    const result = evaluateRules(RULES, TENANT, JOURNEY, ctx, lowConfML, null)
    expect(result.rule_id).toBe('global-rule')
  })

  // ── No match ───────────────────────────────────────────────────────────────

  test('returns no match when no rule conditions are met', () => {
    const scope = { type: 'FIELD', field: 'annualIncome', section: 'employment' }
    const ctx = { time_spent: 100, keystrokes: 1, backspaces: 0, focus_count: 1 }
    const result = evaluateRules(RULES, TENANT, JOURNEY, ctx, ML, scope)
    expect(result.matched).toBe(false)
    expect(result.rule_id).toBeNull()
  })

  // ── Priority ordering with scope ───────────────────────────────────────────

  test('highest-priority scoped rule wins when multiple match', () => {
    // Both income-field-rule (p=100) and global-rule (p=10) could match
    // income-field-rule has higher priority and matching scope
    const scope = { type: 'FIELD', field: 'annualIncome', section: 'employment' }
    const lowConfML = { action: 'continue', confidence: 0.3 }
    const ctx = { time_spent: 6000, keystrokes: 0, backspaces: 0, focus_count: 1 }
    const result = evaluateRules(RULES, TENANT, JOURNEY, ctx, lowConfML, scope)
    expect(result.rule_id).toBe('income-field-rule')
  })
})
