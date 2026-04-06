'use strict'

// Feature: ai-decisioning-platform-v2
// Property 2: Rule Engine priority selection — Validates: Requirements 1.6
// Property 3: Rule Config round-trip — Validates: Requirements 1.11
// Property 4: Condition evaluator correctness — Validates: Requirements 1.4

const { describe, test, expect } = require('@jest/globals')
const fc = require('fast-check')
const { evaluateRules, validateRuleConfig } = require('../../src/rules/ruleEngine')
const { evaluateCondition } = require('../../src/rules/conditionEvaluator')

const OPERATORS = ['gt', 'lt', 'gte', 'lte', 'eq']
const FIELDS = ['timeSpent', 'keystrokes', 'backspaces', 'focus_count']
const FIELD_MAP = { timeSpent: 'time_spent', keystrokes: 'keystrokes', backspaces: 'backspaces', focus_count: 'focus_count' }

const contextArb = fc.record({
  time_spent: fc.integer({ min: 0, max: 20000 }),
  keystrokes: fc.integer({ min: 0, max: 100 }),
  backspaces: fc.integer({ min: 0, max: 50 }),
  focus_count: fc.integer({ min: 0, max: 20 }),
})

const conditionArb = fc.record({
  field: fc.constantFrom(...FIELDS),
  operator: fc.constantFrom(...OPERATORS),
  value: fc.integer({ min: 0, max: 10000 }),
})

const ruleArb = (id) => fc.record({
  id: fc.constant(id),
  priority: fc.integer({ min: 0, max: 200 }),
  tenantId: fc.constant('*'),
  journey: fc.constant('*'),
  conditions: fc.array(conditionArb, { minLength: 1, maxLength: 3 }),
  action: fc.constantFrom('show_help', 'intervene', 'show_nudge', 'continue'),
  metadata: fc.constant({}),
})

describe('Property 2: Rule Engine priority selection', () => {
  test(
    'when multiple rules match, returned rule_id has the maximum priority',
    () => {
      fc.assert(
        fc.property(
          contextArb,
          fc.array(ruleArb('rule-a'), { minLength: 2, maxLength: 5 }).map((rules, idx) =>
            rules.map((r, i) => ({ ...r, id: `rule-${i}` }))
          ),
          (context, rules) => {
            // Force all rules to match by giving them a single always-true condition
            const alwaysMatchRules = rules.map(r => ({
              ...r,
              conditions: [{ field: 'timeSpent', operator: 'gte', value: 0 }],
            }))

            const result = evaluateRules(alwaysMatchRules, 'tenant-1', 'journey', context, { confidence: 0.9 })

            if (!result.matched) return true // no match is fine if rules array is empty

            const matchedRule = alwaysMatchRules.find(r => r.id === result.rule_id)
            const maxPriority = Math.max(...alwaysMatchRules.map(r => r.priority))

            expect(matchedRule).toBeDefined()
            expect(matchedRule.priority).toBe(maxPriority)
          }
        ),
        { numRuns: 100 }
      )
    }
  )
})

describe('Property 3: Rule Config round-trip', () => {
  test(
    'serialize then reload produces identical evaluation results for any context',
    () => {
      fc.assert(
        fc.property(
          contextArb,
          fc.array(ruleArb('r').map((r, i) => ({ ...r, id: `r-${Math.random()}` })), { minLength: 0, maxLength: 5 }),
          (context, rules) => {
            const config = { version: '1.0.0', rules }
            const serialized = JSON.stringify(config)
            const reloaded = JSON.parse(serialized)

            const r1 = evaluateRules(config.rules, 'tenant-1', 'journey', context, { confidence: 0.9 })
            const r2 = evaluateRules(reloaded.rules, 'tenant-1', 'journey', context, { confidence: 0.9 })

            expect(r1.matched).toBe(r2.matched)
            expect(r1.rule_id).toBe(r2.rule_id)
            expect(r1.action).toBe(r2.action)
          }
        ),
        { numRuns: 100 }
      )
    }
  )
})

describe('Property 4: Condition evaluator correctness', () => {
  test(
    'evaluateCondition matches JavaScript comparison for all operators and numeric values',
    () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...FIELDS),
          fc.constantFrom(...OPERATORS),
          fc.integer({ min: 0, max: 10000 }),
          fc.integer({ min: 0, max: 10000 }),
          (field, operator, contextValue, threshold) => {
            const contextKey = FIELD_MAP[field]
            const context = { [contextKey]: contextValue }
            const condition = { field, operator, value: threshold }

            const result = evaluateCondition(condition, context)

            let expected
            switch (operator) {
              case 'gt':  expected = contextValue > threshold; break
              case 'lt':  expected = contextValue < threshold; break
              case 'gte': expected = contextValue >= threshold; break
              case 'lte': expected = contextValue <= threshold; break
              case 'eq':  expected = contextValue === threshold; break
            }

            expect(result).toBe(expected)
          }
        ),
        { numRuns: 200 }
      )
    }
  )
})
