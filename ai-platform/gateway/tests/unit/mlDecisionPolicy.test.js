'use strict'

const { describe, test, expect } = require('@jest/globals')
const { decideWithPolicy, applyGuardrails } = require('../../src/services/mlDecisionPolicy')

function makeAiClient(scoreByAction) {
  return {
    predict: jest.fn(async (_requestId, payload) => {
      const action = payload.candidate_action
      return {
        expected_reward: scoreByAction[action],
        confidence: Math.max(0, Math.min(1, scoreByAction[action] ?? 0)),
        model_version: 'policy-v1',
        top_factors: [{ feature: 'time_spent', impact: '+0.12' }],
      }
    }),
  }
}

describe('mlDecisionPolicy.applyGuardrails', () => {
  test('blocks SHOW_NUDGE for FIELD scope', () => {
    const result = applyGuardrails({
      action: 'SHOW_NUDGE',
      scope: { type: 'FIELD', field: 'income' },
      phase: 'in_form',
      context: {},
      capabilitiesConfig: {},
    })
    expect(result.valid).toBe(false)
    expect(result.reason).toBe('scope_constraint')
  })
})

describe('mlDecisionPolicy.decideWithPolicy', () => {
  test('returns not applied when policy disabled', async () => {
    const result = await decideWithPolicy(
      {
        requestId: 'req-1',
        tenantId: 'tenant-1',
        journey: 'credit-card',
        sessionId: 'sess-1',
        phase: 'in_form',
        decisionType: 'auto',
        scope: { type: 'PAGE', page: 'journey' },
        context: { time_spent: 1000, keystrokes: 10, backspaces: 1, focus_count: 1 },
        capabilitiesConfig: { ml_first_policy: { enabled: false } },
      },
      { aiClient: makeAiClient({}) }
    )
    expect(result.applied).toBe(false)
  })

  test('chooses highest valid reward action in ml_first mode', async () => {
    const aiClient = makeAiClient({
      SHOW_TOOLTIP: 0.72,
      MARK_OPTIONAL: 0.74,
      SHOW_NUDGE: 0.81,
      NONE: 0.15,
    })
    const result = await decideWithPolicy(
      {
        requestId: 'req-2',
        tenantId: 'tenant-1',
        journey: 'credit-card',
        sessionId: 'sess-2',
        phase: 'in_form',
        decisionType: 'auto',
        scope: { type: 'PAGE', page: 'journey' },
        context: {
          time_spent: 8000,
          keystrokes: 2,
          backspaces: 5,
          focus_count: 3,
          progress_ratio: 0.6,
          step_index: 3,
          session_age_ms: 26000,
          fields_touched: 4,
          interventions_shown: 0,
          ms_since_last_intervention: 50000,
        },
        capabilitiesConfig: {
          ml_first_policy: { enabled: true, mode: 'ml_first', epsilon: 0 },
        },
      },
      { aiClient }
    )

    expect(result.applied).toBe(true)
    expect(result.action).toBe('SHOW_NUDGE')
    expect(result.selectedBy).toBe('greedy')
  })

  test('supports deterministic exploration when epsilon is 1', async () => {
    const aiClient = makeAiClient({
      SHOW_TOOLTIP: 0.82,
      MARK_OPTIONAL: 0.76,
      SHOW_NUDGE: 0.74,
      NONE: 0.2,
    })
    const result = await decideWithPolicy(
      {
        requestId: 'req-3',
        tenantId: 'tenant-1',
        journey: 'credit-card',
        sessionId: 'sess-3',
        phase: 'in_form',
        decisionType: 'auto',
        scope: { type: 'PAGE', page: 'journey' },
        context: {
          time_spent: 6000,
          keystrokes: 3,
          backspaces: 4,
          focus_count: 4,
          progress_ratio: 0.6,
          step_index: 3,
          session_age_ms: 26000,
          fields_touched: 4,
          interventions_shown: 0,
          ms_since_last_intervention: 50000,
        },
        capabilitiesConfig: {
          ml_first_policy: { enabled: true, mode: 'ml_first', epsilon: 1 },
        },
      },
      { aiClient }
    )

    expect(result.applied).toBe(true)
    expect(result.selectedBy).toBe('explore')
    expect(result.action).not.toBe('SHOW_TOOLTIP')
  })

  test('does not apply policy when kill switch is on', async () => {
    const result = await decideWithPolicy(
      {
        requestId: 'req-4',
        tenantId: 'tenant-1',
        journey: 'credit-card',
        sessionId: 'sess-4',
        phase: 'in_form',
        decisionType: 'auto',
        scope: { type: 'PAGE', page: 'journey' },
        context: {
          time_spent: 12000,
          keystrokes: 4,
          backspaces: 2,
          focus_count: 3,
          progress_ratio: 0.5,
          step_index: 3,
          session_age_ms: 22000,
          fields_touched: 3,
        },
        capabilitiesConfig: {
          ml_first_policy: { enabled: true, killSwitch: true, mode: 'ml_first' },
        },
      },
      { aiClient: makeAiClient({ SHOW_NUDGE: 0.8, SHOW_TOOLTIP: 0.4, MARK_OPTIONAL: 0.5, NONE: 0.2 }) }
    )
    expect(result.applied).toBe(false)
  })

  test('respects rollout percent in ml_first mode', async () => {
    const aiClient = makeAiClient({
      SHOW_TOOLTIP: 0.73,
      MARK_OPTIONAL: 0.75,
      SHOW_NUDGE: 0.8,
      NONE: 0.15,
    })
    const result = await decideWithPolicy(
      {
        requestId: 'req-5',
        tenantId: 'tenant-1',
        journey: 'credit-card',
        sessionId: 'sess-rollout-0',
        phase: 'in_form',
        decisionType: 'auto',
        scope: { type: 'PAGE', page: 'journey' },
        context: {
          time_spent: 8000,
          keystrokes: 2,
          backspaces: 5,
          focus_count: 3,
          progress_ratio: 0.6,
          step_index: 3,
          session_age_ms: 26000,
          fields_touched: 4,
          interventions_shown: 0,
          ms_since_last_intervention: 50000,
        },
        capabilitiesConfig: {
          ml_first_policy: { enabled: true, mode: 'ml_first', rollout: { percent: 0 } },
        },
      },
      { aiClient }
    )
    expect(result.applied).toBe(false)
    expect(aiClient.predict).not.toHaveBeenCalled()
  })
})
