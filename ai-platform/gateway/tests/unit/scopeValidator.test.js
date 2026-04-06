'use strict'

const { scopeMatches, validateScope, validateDecisionScope } = require('../../src/rules/scopeValidator')

describe('scopeValidator', () => {
  // ── validateScope ──────────────────────────────────────────────────────────

  describe('validateScope', () => {
    test('valid FIELD scope', () => {
      const r = validateScope({ type: 'FIELD', field: 'annualIncome', section: 'employment' })
      expect(r.valid).toBe(true)
    })
    test('valid SECTION scope', () => {
      expect(validateScope({ type: 'SECTION', section: 'employment' }).valid).toBe(true)
    })
    test('valid PAGE scope', () => {
      expect(validateScope({ type: 'PAGE', page: 'step-2' }).valid).toBe(true)
    })
    test('valid GLOBAL scope', () => {
      expect(validateScope({ type: 'GLOBAL' }).valid).toBe(true)
    })
    test('invalid type', () => {
      const r = validateScope({ type: 'UNKNOWN' })
      expect(r.valid).toBe(false)
      expect(r.errors[0]).toMatch(/type must be one of/)
    })
    test('FIELD without field', () => {
      const r = validateScope({ type: 'FIELD' })
      expect(r.valid).toBe(false)
      expect(r.errors[0]).toMatch(/field is required/)
    })
    test('SECTION without section', () => {
      const r = validateScope({ type: 'SECTION' })
      expect(r.valid).toBe(false)
    })
    test('null scope', () => {
      expect(validateScope(null).valid).toBe(false)
    })
  })

  // ── scopeMatches ───────────────────────────────────────────────────────────

  describe('scopeMatches', () => {
    // GLOBAL always matches
    test('GLOBAL matches any request scope', () => {
      expect(scopeMatches({ type: 'GLOBAL' }, { type: 'FIELD', field: 'email', section: 'personal' })).toBe(true)
      expect(scopeMatches({ type: 'GLOBAL' }, null)).toBe(true)
      expect(scopeMatches({ type: 'GLOBAL' }, {})).toBe(true)
    })

    // FIELD scope
    test('FIELD matches same field', () => {
      const rule = { type: 'FIELD', field: 'annualIncome', section: 'employment' }
      const req  = { type: 'FIELD', field: 'annualIncome', section: 'employment' }
      expect(scopeMatches(rule, req)).toBe(true)
    })
    test('FIELD does NOT match different field — income rule on email field', () => {
      const rule = { type: 'FIELD', field: 'annualIncome', section: 'employment' }
      const req  = { type: 'FIELD', field: 'email', section: 'personal' }
      expect(scopeMatches(rule, req)).toBe(false)
    })
    test('FIELD does NOT match when request has no field', () => {
      const rule = { type: 'FIELD', field: 'annualIncome' }
      expect(scopeMatches(rule, {})).toBe(false)
    })
    test('FIELD with section does NOT match different section', () => {
      const rule = { type: 'FIELD', field: 'annualIncome', section: 'employment' }
      const req  = { type: 'FIELD', field: 'annualIncome', section: 'personal' }
      expect(scopeMatches(rule, req)).toBe(false)
    })
    test('FIELD without section matches any section', () => {
      const rule = { type: 'FIELD', field: 'annualIncome' }
      const req  = { type: 'FIELD', field: 'annualIncome', section: 'employment' }
      expect(scopeMatches(rule, req)).toBe(true)
    })

    // SECTION scope
    test('SECTION matches same section', () => {
      const rule = { type: 'SECTION', section: 'employment' }
      const req  = { type: 'FIELD', field: 'annualIncome', section: 'employment' }
      expect(scopeMatches(rule, req)).toBe(true)
    })
    test('SECTION does NOT match different section', () => {
      const rule = { type: 'SECTION', section: 'employment' }
      const req  = { type: 'FIELD', field: 'email', section: 'personal' }
      expect(scopeMatches(rule, req)).toBe(false)
    })
    test('SECTION does NOT match when request has no section', () => {
      const rule = { type: 'SECTION', section: 'employment' }
      expect(scopeMatches(rule, {})).toBe(false)
    })

    // PAGE scope
    test('PAGE matches same page', () => {
      const rule = { type: 'PAGE', page: 'step-2' }
      const req  = { type: 'FIELD', field: 'annualIncome', section: 'employment', page: 'step-2' }
      expect(scopeMatches(rule, req)).toBe(true)
    })
    test('PAGE does NOT match different page', () => {
      const rule = { type: 'PAGE', page: 'step-2' }
      const req  = { type: 'FIELD', field: 'firstName', section: 'personal', page: 'step-1' }
      expect(scopeMatches(rule, req)).toBe(false)
    })
    test('PAGE rule without page restriction matches any page', () => {
      const rule = { type: 'PAGE' }
      const req  = { type: 'FIELD', field: 'annualIncome', page: 'step-2' }
      expect(scopeMatches(rule, req)).toBe(true)
    })

    // No rule scope (legacy)
    test('null rule scope always matches', () => {
      expect(scopeMatches(null, { type: 'FIELD', field: 'email' })).toBe(true)
      expect(scopeMatches(undefined, { type: 'FIELD', field: 'email' })).toBe(true)
    })

    // No request scope
    test('no request scope — only GLOBAL rules match', () => {
      expect(scopeMatches({ type: 'GLOBAL' }, null)).toBe(true)
      expect(scopeMatches({ type: 'FIELD', field: 'annualIncome' }, null)).toBe(false)
      expect(scopeMatches({ type: 'SECTION', section: 'employment' }, null)).toBe(false)
    })
  })

  // ── validateDecisionScope ──────────────────────────────────────────────────

  describe('validateDecisionScope', () => {
    test('valid when scopes match', () => {
      const r = validateDecisionScope(
        { type: 'FIELD', field: 'annualIncome', section: 'employment' },
        { type: 'FIELD', field: 'annualIncome', section: 'employment' }
      )
      expect(r.valid).toBe(true)
    })
    test('invalid when scopes mismatch', () => {
      const r = validateDecisionScope(
        { type: 'FIELD', field: 'annualIncome' },
        { type: 'FIELD', field: 'email' }
      )
      expect(r.valid).toBe(false)
      expect(r.reason).toMatch(/mismatch/)
    })
    test('valid when no rule scope', () => {
      expect(validateDecisionScope(null, { type: 'FIELD', field: 'email' }).valid).toBe(true)
    })
  })
})
