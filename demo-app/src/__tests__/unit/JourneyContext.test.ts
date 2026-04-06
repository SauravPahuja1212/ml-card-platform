import { describe, expect, test } from 'vitest'
import { INITIAL_JOURNEY_STATE, journeyReducer } from '../../contexts/JourneyContext'
import type { JourneyState } from '../../types'

function baseState(): JourneyState {
  return {
    ...INITIAL_JOURNEY_STATE,
    screen: 'journey',
    currentStep: 2,
  }
}

describe('journeyReducer cooldown behavior', () => {
  test('does not apply cooldown when clearing NO_ACTION state', () => {
    const state: JourneyState = {
      ...baseState(),
      decision: {
        action: 'NO_ACTION',
        message: '',
        confidence: 0.6,
        model_version: 'v1',
        rule_id: null,
        experiment_variant: null,
        scope: { type: 'FIELD', field: 'annualIncome' },
        drop_off_risk: null,
        drop_off_confidence: null,
      },
      adaptation: {
        action: 'NO_ACTION',
        triggerFieldId: 'annualIncome',
        helpText: null,
        nudgeDismissed: false,
        rule_id: null,
        experiment_variant: null,
        scope: { type: 'FIELD', field: 'annualIncome' },
        shownAt: Date.now(),
      },
      hintCooldownUntil: 0,
    }

    const next = journeyReducer(state, { type: 'CLEAR_DECISION', withCooldown: true })
    expect(next.hintCooldownUntil).toBe(0)
  })

  test('applies cooldown when clearing an active intervention', () => {
    const state: JourneyState = {
      ...baseState(),
      decision: {
        action: 'SHOW_TOOLTIP',
        message: 'Help',
        confidence: 0.8,
        model_version: 'v1',
        rule_id: 'income-hesitant',
        experiment_variant: null,
        scope: { type: 'FIELD', field: 'annualIncome' },
        drop_off_risk: null,
        drop_off_confidence: null,
      },
      adaptation: {
        action: 'SHOW_TOOLTIP',
        triggerFieldId: 'annualIncome',
        helpText: 'Help',
        nudgeDismissed: false,
        rule_id: 'income-hesitant',
        experiment_variant: null,
        scope: { type: 'FIELD', field: 'annualIncome' },
        shownAt: Date.now(),
      },
      hintCooldownUntil: 0,
    }

    const next = journeyReducer(state, { type: 'CLEAR_DECISION', withCooldown: true })
    expect(next.hintCooldownUntil).toBeGreaterThan(Date.now())
  })
})
