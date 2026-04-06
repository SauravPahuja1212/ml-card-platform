'use strict'

const { evaluateConditions } = require('./conditionEvaluator')
const { scopeMatches, validateScope, validateDecisionScope } = require('./scopeValidator')

/**
 * Validates a Rule_Config object including scope fields.
 * @param {object} config
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateRuleConfig(config) {
  const errors = []

  if (!config || typeof config !== 'object') {
    errors.push('config must be an object')
    return { valid: false, errors }
  }
  if (typeof config.version !== 'string') {
    errors.push('config.version must be a string')
  }
  if (!Array.isArray(config.rules)) {
    errors.push('config.rules must be an array')
    return { valid: false, errors }
  }

  for (const rule of config.rules) {
    if (!rule.id) errors.push(`rule missing id: ${JSON.stringify(rule)}`)
    if (typeof rule.priority !== 'number') errors.push(`rule ${rule.id}: priority must be a number`)
    if (!rule.tenantId) errors.push(`rule ${rule.id}: tenantId is required`)
    if (!rule.journey) errors.push(`rule ${rule.id}: journey is required`)
    if (!Array.isArray(rule.conditions)) errors.push(`rule ${rule.id}: conditions must be an array`)
    if (!rule.action) errors.push(`rule ${rule.id}: action is required`)

    // Validate scope if present
    if (rule.scope) {
      const scopeResult = validateScope(rule.scope)
      if (!scopeResult.valid) {
        errors.push(...scopeResult.errors.map(e => `rule ${rule.id}: ${e}`))
      }
    }
  }

  return { valid: errors.length === 0, errors }
}

/**
 * Evaluates rules against context, enforcing scope isolation.
 *
 * Scope filtering happens BEFORE condition evaluation — a rule is skipped
 * entirely if its scope does not match the request scope.
 *
 * @param {object[]} rules        - Loaded rule array
 * @param {string}   tenantId
 * @param {string}   journey
 * @param {object}   context      - Behavioral metrics
 * @param {object}   mlResult     - { action, confidence }
 * @param {object}   [requestScope] - { type?, field?, section?, page? } from the request
 * @returns {{ action, rule_id, matched, metadata, scope }}
 */
function evaluateRules(rules, tenantId, journey, context, mlResult, requestScope) {
  if (!Array.isArray(rules) || rules.length === 0) {
    return { action: null, rule_id: null, matched: false, metadata: null, scope: null }
  }

  const evalContext = { ...context, confidence: mlResult?.confidence }

  const applicable = rules.filter(rule => {
    // 1. Tenant + journey filter
    const tenantMatch = rule.tenantId === '*' || rule.tenantId === tenantId
    const journeyMatch = rule.journey === '*' || rule.journey === journey
    if (!tenantMatch || !journeyMatch) return false

    // 2. Scope filter — skip rule if scope doesn't match request context
    if (!scopeMatches(rule.scope, requestScope)) {
      return false
    }

    return true
  })

  // Sort by priority descending
  const sorted = applicable.slice().sort((a, b) => (b.priority || 0) - (a.priority || 0))

  for (const rule of sorted) {
    if (evaluateConditions(rule.conditions, evalContext)) {
      // Post-match scope validation (defence-in-depth)
      const scopeCheck = validateDecisionScope(rule.scope, requestScope)
      if (!scopeCheck.valid) {
        console.warn(JSON.stringify({
          level: 'warn',
          event: 'scope_mismatch_rejected',
          ruleId: rule.id,
          reason: scopeCheck.reason,
        }))
        continue
      }

      return {
        action: rule.action,
        rule_id: rule.id,
        matched: true,
        metadata: rule.metadata || null,
        scope: rule.scope || null,
      }
    }
  }

  return { action: null, rule_id: null, matched: false, metadata: null, scope: null }
}

module.exports = { validateRuleConfig, evaluateRules }
