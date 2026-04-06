'use strict'

/**
 * scopeValidator.js
 *
 * Enforces strict decision scoping so no rule fires outside its intended context.
 *
 * Scope types (in order of specificity):
 *   FIELD   — applies only to a specific field (and optionally section)
 *   SECTION — applies to all fields within a section
 *   PAGE    — applies to all sections on a page/step
 *   GLOBAL  — applies everywhere
 *
 * Matching rules:
 *   GLOBAL  → always matches any request scope
 *   PAGE    → matches if requestScope.page === rule.scope.page (or rule has no page)
 *   SECTION → matches if requestScope.section === rule.scope.section
 *   FIELD   → matches if requestScope.field === rule.scope.field
 *             AND (rule.scope.section is absent OR requestScope.section === rule.scope.section)
 */

const VALID_SCOPE_TYPES = ['FIELD', 'SECTION', 'PAGE', 'GLOBAL']

/**
 * Validates a scope object from a rule config.
 * @param {object} scope
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateScope(scope) {
  const errors = []
  if (!scope || typeof scope !== 'object') {
    errors.push('scope must be an object')
    return { valid: false, errors }
  }
  if (!VALID_SCOPE_TYPES.includes(scope.type)) {
    errors.push(`scope.type must be one of: ${VALID_SCOPE_TYPES.join(', ')}`)
  }
  if (scope.type === 'FIELD' && !scope.field) {
    errors.push('scope.field is required when scope.type is FIELD')
  }
  if (scope.type === 'SECTION' && !scope.section) {
    errors.push('scope.section is required when scope.type is SECTION')
  }
  if (scope.type === 'PAGE' && !scope.page) {
    errors.push('scope.page is required when scope.type is PAGE')
  }
  return { valid: errors.length === 0, errors }
}

/**
 * Checks whether a rule's scope matches the incoming request scope.
 *
 * @param {object} ruleScope     - Scope defined on the rule config
 * @param {object} requestScope  - Scope from the incoming request { field?, section?, page? }
 * @returns {boolean}
 */
function scopeMatches(ruleScope, requestScope) {
  if (!ruleScope) return true          // legacy rules without scope — allow through
  if (!requestScope) return ruleScope.type === 'GLOBAL'  // no request scope → only GLOBAL rules fire

  switch (ruleScope.type) {
    case 'GLOBAL':
      return true

    case 'PAGE':
      // Matches if request is on the same page, or rule has no page restriction
      if (!ruleScope.page) return true
      return requestScope.page === ruleScope.page

    case 'SECTION':
      // Matches if request is in the same section
      if (!requestScope.section) return false
      return requestScope.section === ruleScope.section

    case 'FIELD':
      // Matches if request targets the same field
      if (!requestScope.field) return false
      if (requestScope.field !== ruleScope.field) return false
      // If rule also specifies a section, request must be in that section
      if (ruleScope.section && requestScope.section !== ruleScope.section) return false
      return true

    default:
      return false
  }
}

/**
 * Validates that a decision result's scope is consistent with the request scope.
 * Used as a post-rule-evaluation guard.
 *
 * @param {object} ruleScope     - Scope from the matched rule
 * @param {object} requestScope  - Scope from the request
 * @returns {{ valid: boolean, reason?: string }}
 */
function validateDecisionScope(ruleScope, requestScope) {
  if (!ruleScope) return { valid: true }
  if (!scopeMatches(ruleScope, requestScope)) {
    return {
      valid: false,
      reason: `Decision scope mismatch: rule scope ${JSON.stringify(ruleScope)} does not match request scope ${JSON.stringify(requestScope)}`,
    }
  }
  return { valid: true }
}

module.exports = { validateScope, scopeMatches, validateDecisionScope, VALID_SCOPE_TYPES }
