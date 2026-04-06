'use strict'

// Feature: ai-decisioning-platform-v2
// Validates: Requirements 1.4, 1.5

/**
 * Field name mapping from Rule_Config field names to context keys.
 */
const FIELD_MAP = {
  timeSpent: 'time_spent',
  keystrokes: 'keystrokes',
  backspaces: 'backspaces',
  focus_count: 'focus_count',
  field: 'field',
  confidence: 'confidence',
}

/**
 * Evaluates a single condition against a context value.
 *
 * @param {{ field: string, operator: string, value: number }} condition
 * @param {object} context - { time_spent, keystrokes, backspaces, focus_count, confidence? }
 * @returns {boolean}
 */
function evaluateCondition(condition, context) {
  const contextKey = FIELD_MAP[condition.field] || condition.field
  const contextValue = context[contextKey]

  if (contextValue === undefined || contextValue === null) return false

  switch (condition.operator) {
    case 'gt':  return contextValue > condition.value
    case 'lt':  return contextValue < condition.value
    case 'gte': return contextValue >= condition.value
    case 'lte': return contextValue <= condition.value
    case 'eq':  return contextValue === condition.value
    default:
      console.warn(JSON.stringify({ level: 'warn', event: 'unknown_operator', operator: condition.operator }))
      return false
  }
}

/**
 * Evaluates an array of conditions with AND semantics — all must pass.
 *
 * @param {object[]} conditions
 * @param {object} context
 * @returns {boolean}
 */
function evaluateConditions(conditions, context) {
  if (!Array.isArray(conditions) || conditions.length === 0) return false
  return conditions.every(c => evaluateCondition(c, context))
}

module.exports = { evaluateCondition, evaluateConditions }
