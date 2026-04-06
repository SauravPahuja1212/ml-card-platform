import { describe, expect, test } from '@jest/globals'
import { isScopeSafe } from '../../src/hooks'

describe('isScopeSafe', () => {
  test('accepts exact field matches', () => {
    expect(
      isScopeSafe(
        { type: 'FIELD', field: 'annualIncome', section: 'employment' },
        'annualIncome',
        'employment'
      )
    ).toBe(true)
  })

  test('accepts configured alias matches', () => {
    expect(
      isScopeSafe(
        { type: 'FIELD', field: 'income', section: 'employment' },
        'annualIncome',
        'employment'
      )
    ).toBe(true)
  })

  test('rejects mismatched field aliases', () => {
    expect(
      isScopeSafe(
        { type: 'FIELD', field: 'email', section: 'personal' },
        'annualIncome',
        'employment'
      )
    ).toBe(false)
  })
})
