'use strict'

// ML-first policy module:
// 1) score each candidate action for expected reward
// 2) enforce runtime guardrails (scope/phase/budget/cooldown)
// 3) optionally explore alternatives via epsilon-greedy
// 4) return one normalized action for the decision pipeline
const ACTION_SPACE = ['SHOW_TOOLTIP', 'MARK_OPTIONAL', 'SHOW_NUDGE', 'SHOW_CARD_FIT', 'NONE']
const INTERVENTION_ACTIONS = new Set(['SHOW_TOOLTIP', 'MARK_OPTIONAL', 'SHOW_NUDGE'])

const DEFAULT_POLICY_CONFIG = {
  enabled: false,
  mode: 'hybrid', // hybrid | ml_first | rules_first
  hybridTrafficPercent: 20,
  epsilon: 0.2,
  rewardWeights: {
    completion: 0.35,
    approval_proxy: 0.2,
    activation: 0.1,
    ux_penalty: 1,
  },
  uxPenaltyByAction: {
    SHOW_TOOLTIP: 0.03,
    MARK_OPTIONAL: 0.02,
    SHOW_NUDGE: 0.05,
    SHOW_CARD_FIT: 0.01,
    NONE: 0,
  },
  policyMessages: {
    SHOW_TOOLTIP: 'Quick tip: check this section before you continue.',
    MARK_OPTIONAL: 'You can skip this for now and continue.',
    SHOW_NUDGE: 'You are close to completion. Keep going for a faster decision.',
    SHOW_CARD_FIT: 'Top matches selected for your needs. Compare and continue with confidence.',
    NONE: '',
  },
}

function hashString(input) {
  let h = 2166136261
  const str = String(input || '')
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i)
    h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)
  }
  return Math.abs(h >>> 0)
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}

function toNumber(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function resolvePolicyConfig(capabilitiesConfig) {
  const configured = capabilitiesConfig?.ml_first_policy || {}
  return {
    ...DEFAULT_POLICY_CONFIG,
    ...configured,
    rewardWeights: {
      ...DEFAULT_POLICY_CONFIG.rewardWeights,
      ...(configured.rewardWeights || {}),
    },
    uxPenaltyByAction: {
      ...DEFAULT_POLICY_CONFIG.uxPenaltyByAction,
      ...(configured.uxPenaltyByAction || {}),
    },
    policyMessages: {
      ...DEFAULT_POLICY_CONFIG.policyMessages,
      ...(configured.policyMessages || {}),
    },
  }
}

function phaseForPolicy(phase, decisionType) {
  if (phase) return phase
  if (decisionType === 'card_fit') return 'pre_form'
  return 'in_form'
}

function allowedActionsForRequest({ phase, decisionType }) {
  const resolvedPhase = phaseForPolicy(phase, decisionType)

  if (decisionType === 'card_fit') return ['SHOW_CARD_FIT', 'NONE']
  if (decisionType === 'abandonment') return ['SHOW_NUDGE', 'MARK_OPTIONAL', 'SHOW_TOOLTIP', 'NONE']
  if (decisionType === 'quality_guidance') return ['SHOW_TOOLTIP', 'MARK_OPTIONAL', 'NONE']

  if (resolvedPhase === 'pre_form') return ['SHOW_CARD_FIT', 'NONE']
  return ['SHOW_TOOLTIP', 'MARK_OPTIONAL', 'SHOW_NUDGE', 'NONE']
}

function scopeAllowsAction(scope, action) {
  const type = scope?.type
  if (!type) return false
  if (action === 'NONE') return true
  if (action === 'SHOW_CARD_FIT') return type === 'PAGE' || type === 'GLOBAL'
  if (action === 'SHOW_NUDGE') return type === 'PAGE' || type === 'GLOBAL'
  if (action === 'MARK_OPTIONAL') return type === 'FIELD' || type === 'SECTION'
  if (action === 'SHOW_TOOLTIP') return true
  return false
}

function actionAllowedByPhase(action, phase) {
  const resolvedPhase = phaseForPolicy(phase, 'auto')
  if (resolvedPhase === 'pre_form') return action === 'SHOW_CARD_FIT' || action === 'NONE'
  return action !== 'SHOW_CARD_FIT'
}

function applyGuardrails({ action, scope, phase, context, capabilitiesConfig }) {
  if (!ACTION_SPACE.includes(action)) {
    return { valid: false, reason: 'unknown_action' }
  }
  if (!actionAllowedByPhase(action, phase)) {
    return { valid: false, reason: 'phase_constraint' }
  }
  if (!scopeAllowsAction(scope, action)) {
    return { valid: false, reason: 'scope_constraint' }
  }

  if (!INTERVENTION_ACTIONS.has(action)) return { valid: true, reason: null }

  const budget = {
    maxInterventionsPerSession: 3,
    cooldownMs: 8000,
    ...(capabilitiesConfig?.attention_budget || {}),
  }
  const interventionsShown = toNumber(context?.interventions_shown, 0)
  const msSinceLast = toNumber(context?.ms_since_last_intervention, Number.POSITIVE_INFINITY)

  if (interventionsShown >= budget.maxInterventionsPerSession) {
    return { valid: false, reason: 'attention_budget' }
  }
  if (msSinceLast < budget.cooldownMs) {
    return { valid: false, reason: 'cooldown' }
  }
  return { valid: true, reason: null }
}

function normalizePolicyAction(action) {
  if (action === 'NONE') return 'NO_ACTION'
  return action
}

function shouldUsePolicy({ config, sessionId, requestId }) {
  if (!config.enabled) return false
  if (config.mode === 'rules_first') return false
  if (config.mode === 'ml_first') return true

  const pct = clamp(toNumber(config.hybridTrafficPercent, 20), 0, 100)
  const bucket = hashString(`${sessionId || ''}:${requestId || ''}`) % 100
  return bucket < pct
}

function shouldExplore({ config, sessionId, requestId, decisionType, phase }) {
  const epsilon = clamp(toNumber(config.epsilon, 0.2), 0, 1)
  if (epsilon <= 0) return false
  const seed = `${sessionId || ''}:${requestId || ''}:${decisionType || ''}:${phaseForPolicy(phase, decisionType)}`
  const draw = (hashString(seed) % 1000) / 1000
  return draw < epsilon
}

async function scoreActions(params, deps) {
  const {
    requestId,
    tenantId,
    journey,
    sessionId,
    context,
    phase,
    decisionType,
    capabilitiesConfig,
  } = params
  const { aiClient } = deps

  const policyConfig = resolvePolicyConfig(capabilitiesConfig)
  const actions = allowedActionsForRequest({ phase, decisionType })
  const policyPhase = phaseForPolicy(phase, decisionType)

  const scored = await Promise.all(actions.map(async (action) => {
    const response = await aiClient.predict(requestId, {
      tenantId,
      journey,
      context: {
        ...(context || {}),
        phase: policyPhase,
      },
      decision_type: 'policy',
      candidate_action: action,
      reward_weights: policyConfig.rewardWeights,
      ux_penalty: policyConfig.uxPenaltyByAction[action] ?? 0,
    })

    if (response?.error || typeof response?.expected_reward !== 'number') {
      return {
        action,
        normalizedAction: normalizePolicyAction(action),
        expectedReward: null,
        confidence: null,
        modelVersion: null,
        topFactors: [],
        valid: false,
        blockedBy: 'model_unavailable',
      }
    }

    const guardrail = applyGuardrails({
      action,
      scope: params.scope,
      phase: policyPhase,
      context,
      capabilitiesConfig,
    })
    return {
      action,
      normalizedAction: normalizePolicyAction(action),
      expectedReward: response.expected_reward,
      confidence: typeof response.confidence === 'number'
        ? clamp(response.confidence, 0, 1)
        : clamp(response.expected_reward, 0, 1),
      modelVersion: response.model_version || 'policy-v1',
      topFactors: Array.isArray(response.top_factors) ? response.top_factors : [],
      shadow: response.shadow || null,
      valid: guardrail.valid,
      blockedBy: guardrail.reason,
      rawResponse: response,
    }
  }))

  return { scored, policyConfig, policyPhase }
}

async function decideWithPolicy(params, deps) {
  const config = resolvePolicyConfig(params.capabilitiesConfig)
  if (!shouldUsePolicy({ config, sessionId: params.sessionId, requestId: params.requestId })) {
    return { applied: false, reason: 'policy_disabled_or_outside_hybrid_rollout' }
  }

  const { scored, policyConfig, policyPhase } = await scoreActions(params, deps)
  const validScored = scored.filter((s) => s.valid && typeof s.expectedReward === 'number')
  if (validScored.length === 0) {
    return { applied: false, reason: 'no_valid_ml_actions', scores: scored }
  }

  validScored.sort((a, b) => b.expectedReward - a.expectedReward)
  const best = validScored[0]
  const explore = shouldExplore({
    config: policyConfig,
    sessionId: params.sessionId,
    requestId: params.requestId,
    decisionType: params.decisionType,
    phase: policyPhase,
  })

  let chosen = best
  let selectedBy = 'greedy'
  if (explore && validScored.length > 1) {
    const alternatives = validScored.slice(1)
    const idx = hashString(`${params.requestId}:${params.sessionId}:explore`) % alternatives.length
    chosen = alternatives[idx]
    selectedBy = 'explore'
  }

  return {
    applied: true,
    action: chosen.normalizedAction,
    confidence: chosen.confidence,
    expectedReward: chosen.expectedReward,
    modelVersion: chosen.modelVersion,
    topFactors: chosen.topFactors || [],
    shadow: chosen.shadow || null,
    selectedBy,
    exploration: selectedBy === 'explore',
    scoreBoard: scored.map((s) => ({
      action: s.normalizedAction,
      rawAction: s.action,
      expectedReward: s.expectedReward,
      confidence: s.confidence,
      valid: s.valid,
      blockedBy: s.blockedBy || null,
      modelVersion: s.modelVersion,
    })),
    message: policyConfig.policyMessages[chosen.action] || '',
  }
}

module.exports = {
  ACTION_SPACE,
  decideWithPolicy,
  applyGuardrails,
  normalizePolicyAction,
  resolvePolicyConfig,
}
