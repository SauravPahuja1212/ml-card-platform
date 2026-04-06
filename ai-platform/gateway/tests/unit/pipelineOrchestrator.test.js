'use strict'

const { describe, test, expect } = require('@jest/globals')
const { runPipeline } = require('../../src/pipeline/pipelineOrchestrator')

const BASE_PARAMS = {
  requestId: 'req-001',
  tenantId: 'tenant-1',
  journey: 'credit-card',
  sessionId: 'sess-abc',
  context: { time_spent: 1000, keystrokes: 5, backspaces: 1, focus_count: 2 },
  market: 'US',
}

const RULES_CONFIG = {
  version: '1.0.0',
  rules: [
    {
      id: 'near-drop-off',
      priority: 100,
      tenantId: '*',
      journey: '*',
      conditions: [
        { field: 'timeSpent', operator: 'gte', value: 5000 },
        { field: 'keystrokes', operator: 'eq', value: 0 },
      ],
      action: 'SHOW_TOOLTIP',
      metadata: { tooltipKey: 'income-stalled', level: 'high' },
    },
  ],
}

const TOOLTIPS_CONFIG = {
  version: '1.0.0',
  tooltips: {
    'income-stalled': {
      default: { mild: 'Default mild', moderate: 'Default moderate', high: 'Default high' },
      US: { mild: 'US mild', moderate: 'US moderate', high: 'US high' },
    },
  },
}

const EXPERIMENTS_CONFIG = {
  version: '1.0.0',
  experiments: [],
}

const CAPABILITIES_CONFIG = {
  version: '1.0.0',
  rule_engine: {
    guardrailOnly: true,
  },
  abandonment: {
    thresholds: { save_resume: 0.72, nudge: 0.6 },
  },
  quality_guidance: {
    thresholds: { hint: 0.35 },
  },
}

function makeConfigLoader(overrides = {}) {
  return {
    get: jest.fn(async (type) => {
      if (type === 'rules') return overrides.rules || RULES_CONFIG
      if (type === 'tooltips') return overrides.tooltips || TOOLTIPS_CONFIG
      if (type === 'experiments') return overrides.experiments || EXPERIMENTS_CONFIG
      if (type === 'capabilities') return overrides.capabilities || CAPABILITIES_CONFIG
      return {}
    }),
  }
}

describe('runPipeline', () => {
  test('AI unavailable throws error with code AI_UNAVAILABLE', async () => {
    const services = {
      aiClient: { predict: jest.fn().mockResolvedValue({ error: true, message: 'timeout' }) },
      configLoader: makeConfigLoader(),
    }
    await expect(runPipeline(BASE_PARAMS, services)).rejects.toMatchObject({ code: 'AI_UNAVAILABLE' })
  })

  test('no rule match → uses ML output action', async () => {
    const services = {
      aiClient: { predict: jest.fn().mockResolvedValue({ action: 'continue', message: 'ok', confidence: 0.9, model_version: 'v1' }) },
      configLoader: makeConfigLoader(),
    }
    const result = await runPipeline(BASE_PARAMS, services)
    expect(result.action).toBe('NO_ACTION')
    expect(result.rule_id).toBeNull()
    expect(result.experiment_variant).toBeNull()
  })

  test('rule match does not override ML action when guardrail-only mode is enabled', async () => {
    const services = {
      aiClient: { predict: jest.fn().mockResolvedValue({ action: 'continue', message: 'ok', confidence: 0.9, model_version: 'v1' }) },
      configLoader: makeConfigLoader(),
    }
    const params = {
      ...BASE_PARAMS,
      context: { time_spent: 6000, keystrokes: 0, backspaces: 0, focus_count: 1 },
    }
    const result = await runPipeline(params, services)
    expect(result.action).toBe('NO_ACTION')
    expect(result.rule_id).toBeNull()
    expect(result.metadata.ruleMatched).toBe(true)
    expect(result.metadata.guardrailApplied).toBe(false)
    expect(result.mlAction).toBe('continue')
  })

  test('rule match overrides action when guardrail-only mode is disabled', async () => {
    const services = {
      aiClient: { predict: jest.fn().mockResolvedValue({ action: 'continue', message: 'ok', confidence: 0.9, model_version: 'v1' }) },
      configLoader: makeConfigLoader({
        capabilities: {
          ...CAPABILITIES_CONFIG,
          rule_engine: { guardrailOnly: false },
        },
      }),
    }
    const params = {
      ...BASE_PARAMS,
      context: { time_spent: 6000, keystrokes: 0, backspaces: 0, focus_count: 1 },
    }
    const result = await runPipeline(params, services)
    expect(result.action).toBe('SHOW_TOOLTIP')
    expect(result.rule_id).toBe('near-drop-off')
  })

  test('result contains all required fields', async () => {
    const services = {
      aiClient: { predict: jest.fn().mockResolvedValue({ action: 'continue', message: 'ok', confidence: 0.85, model_version: 'v2' }) },
      configLoader: makeConfigLoader(),
    }
    const result = await runPipeline(BASE_PARAMS, services)
    expect(typeof result.action).toBe('string')
    expect(typeof result.confidence).toBe('number')
    expect(typeof result.model_version).toBe('string')
    expect(result.model_version).toBe('v2')
  })

  test('suppresses non-high-confidence interventions to NO_ACTION', async () => {
    const services = {
      aiClient: { predict: jest.fn().mockResolvedValue({ action: 'show_help', message: 'assist', confidence: 0.52, model_version: 'v1' }) },
      configLoader: makeConfigLoader(),
    }
    const result = await runPipeline(BASE_PARAMS, services)
    expect(result.action).toBe('NO_ACTION')
    expect(result.metadata.confidenceBand).toBe('MEDIUM')
    expect(result.metadata.suppressedBy).toBe('low_confidence')
  })

  test('recommendationEngine.enrich is called when provided', async () => {
    const enrich = jest.fn(async (r) => ({ ...r, enriched: true }))
    const services = {
      aiClient: { predict: jest.fn().mockResolvedValue({ action: 'continue', message: 'ok', confidence: 0.9, model_version: 'v1' }) },
      configLoader: makeConfigLoader(),
      recommendationEngine: { enrich },
    }
    const result = await runPipeline(BASE_PARAMS, services)
    expect(enrich).toHaveBeenCalled()
    expect(result.enriched).toBe(true)
  })

  test('personalizationLayer.apply is called when userProfile provided', async () => {
    const apply = jest.fn(async (r) => ({ ...r, personalized: true }))
    const services = {
      aiClient: { predict: jest.fn().mockResolvedValue({ action: 'continue', message: 'ok', confidence: 0.9, model_version: 'v1' }) },
      configLoader: makeConfigLoader(),
      personalizationLayer: { apply },
    }
    const result = await runPipeline({ ...BASE_PARAMS, userProfile: { userId: 'u1' } }, services)
    expect(apply).toHaveBeenCalled()
    expect(result.personalized).toBe(true)
  })

  test('abandonment decision_type blocks save/resume in early journey stage', async () => {
    const services = {
      aiClient: { predict: jest.fn() },
      configLoader: makeConfigLoader(),
    }

    const result = await runPipeline(
      {
        ...BASE_PARAMS,
        phase: 'in_form',
        decision_type: 'abandonment',
        scope: { type: 'PAGE', page: 'journey' },
        context: {
          time_spent: 26000,
          keystrokes: 0,
          backspaces: 12,
          focus_count: 6,
          errors: 3,
          step_index: 1,
          progress_ratio: 0,
          session_age_ms: 5000,
          fields_touched: 1,
        },
      },
      services
    )

    expect(result.action).toBe('NO_ACTION')
  })

  test('abandonment decision_type allows save/resume in late stage with high risk', async () => {
    const services = {
      aiClient: { predict: jest.fn() },
      configLoader: makeConfigLoader(),
    }

    const result = await runPipeline(
      {
        ...BASE_PARAMS,
        phase: 'in_form',
        decision_type: 'abandonment',
        scope: { type: 'PAGE', page: 'journey' },
        context: {
          time_spent: 28000,
          keystrokes: 3,
          backspaces: 12,
          focus_count: 6,
          errors: 4,
          step_index: 3,
          progress_ratio: 0.66,
          session_age_ms: 30000,
          fields_touched: 4,
        },
      },
      services
    )

    expect(result.action).toBe('SHOW_SAVE_RESUME')
  })

  test('auto decision uses ML-first policy when enabled', async () => {
    const services = {
      aiClient: {
        predict: jest.fn(async (_requestId, payload) => {
          if (payload.decision_type === 'policy') {
            const scoreByAction = {
              SHOW_TOOLTIP: 0.72,
              MARK_OPTIONAL: 0.76,
              SHOW_NUDGE: 0.82,
              NONE: 0.2,
            }
            return {
              expected_reward: scoreByAction[payload.candidate_action] ?? 0.1,
              confidence: scoreByAction[payload.candidate_action] ?? 0.1,
              action: payload.candidate_action,
              model_version: 'policy-v1.0.0',
              top_factors: [{ feature: 'hesitation_score', impact: '+0.14' }],
            }
          }
          return { action: 'continue', message: 'ok', confidence: 0.9, model_version: 'v1' }
        }),
      },
      configLoader: makeConfigLoader({
        capabilities: {
          ...CAPABILITIES_CONFIG,
          ml_first_policy: { enabled: true, mode: 'ml_first', epsilon: 0 },
        },
      }),
    }

    const result = await runPipeline(
      {
        ...BASE_PARAMS,
        phase: 'in_form',
        decision_type: 'auto',
        scope: { type: 'PAGE', page: 'journey' },
        context: {
          ...BASE_PARAMS.context,
          progress_ratio: 0.62,
          step_index: 3,
          session_age_ms: 26000,
          fields_touched: 4,
          interventions_shown: 0,
          ms_since_last_intervention: 50000,
        },
      },
      services
    )

    expect(result.action).toBe('SHOW_NUDGE')
    expect(result.rule_id).toBe('ml-policy-auto-v1')
    expect(result.metadata.source).toBeUndefined()
    expect(Array.isArray(result.metadata.alternativeScores)).toBe(true)
  })

  test('auto decision falls back to rules/heuristics when policy model is unavailable', async () => {
    const services = {
      aiClient: {
        predict: jest.fn(async (_requestId, payload) => {
          if (payload.decision_type === 'policy') {
            return { error: true, message: 'policy model unavailable' }
          }
          return { action: 'continue', message: 'ok', confidence: 0.9, model_version: 'v1' }
        }),
      },
      configLoader: makeConfigLoader({
        capabilities: {
          ...CAPABILITIES_CONFIG,
          ml_first_policy: { enabled: true, mode: 'ml_first', epsilon: 0 },
        },
      }),
    }

    const result = await runPipeline(
      {
        ...BASE_PARAMS,
        phase: 'in_form',
        decision_type: 'auto',
        scope: { type: 'PAGE', page: 'journey' },
      },
      services
    )

    expect(['NO_ACTION', 'SHOW_QUALITY_HINT', 'SHOW_NUDGE', 'SHOW_SAVE_RESUME']).toContain(result.action)
    expect(result.model_version).toBeTruthy()
  })
})
