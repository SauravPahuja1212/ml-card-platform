'use strict'

// Feature: ai-decisioning-platform-v2
// Validates: Requirements 4.1, 4.2, 4.5, 4.6, 4.7, 11.1, 12.1, 12.4, 12.5

const { buildFeatures } = require('./featureBuilder')
const { evaluateRules } = require('../rules/ruleEngine')
const { assignVariant } = require('../services/experimentService')
const { createTooltipService } = require('../services/tooltipService')
const { decideWithPolicy } = require('../services/mlDecisionPolicy')
const {
  buildCardFitRecommendations,
  evaluateAbandonment,
  evaluateQualityGuidance,
} = require('../services/preAcquisitionService')
const DEFAULT_PRIORITY_ORDER = ['CARD_FIT', 'ABANDONMENT', 'QUALITY_GUIDANCE']

function normalizeAction(raw) {
  switch (raw) {
    case 'show_help':
    case 'SHOW_HELP':
    case 'SHOW_TOOLTIP':
      return 'SHOW_TOOLTIP'
    case 'intervene':
    case 'SIMPLIFY_FORM':
    case 'MARK_OPTIONAL':
      return 'MARK_OPTIONAL'
    case 'COLLAPSE_SECTION':
      return 'COLLAPSE_SECTION'
    case 'show_nudge':
    case 'SHOW_NUDGE':
      return 'SHOW_NUDGE'
    case 'SHOW_CARD_FIT':
      return 'SHOW_CARD_FIT'
    case 'SHOW_SAVE_RESUME':
      return 'SHOW_SAVE_RESUME'
    case 'SHOW_QUALITY_HINT':
      return 'SHOW_QUALITY_HINT'
    case 'continue':
    case 'NO_ACTION':
      return 'NO_ACTION'
    default:
      return raw || 'NO_ACTION'
  }
}

function confidenceBand(score) {
  const value = Number.isFinite(Number(score)) ? Math.max(0, Math.min(1, Number(score))) : 0
  if (value >= 0.7) return 'HIGH'
  if (value >= 0.3) return 'MEDIUM'
  return 'LOW'
}

function applyConfidenceGate(action, score) {
  const normalizedAction = normalizeAction(action)
  const band = confidenceBand(score)
  if (normalizedAction === 'NO_ACTION') {
    return { action: normalizedAction, confidenceBand: band, suppressed: false }
  }
  if (band === 'HIGH') {
    return { action: normalizedAction, confidenceBand: band, suppressed: false }
  }
  return { action: 'NO_ACTION', confidenceBand: band, suppressed: true }
}

function resolvePriorityOrder(capabilitiesConfig) {
  const configured = capabilitiesConfig?.priority_order
  if (!Array.isArray(configured) || configured.length === 0) return DEFAULT_PRIORITY_ORDER
  return configured.map((v) => String(v || '').toUpperCase()).filter(Boolean)
}

function shouldApplyRuleAsGuardrail(ruleResult, capabilitiesConfig) {
  if (!ruleResult?.matched) return false
  if (capabilitiesConfig?.rule_engine?.guardrailOnly === false) return true
  const action = normalizeAction(ruleResult.action)
  return action === 'NO_ACTION' || ruleResult.metadata?.guardrail === true
}

function experimentIdForPreAcq(decisionType) {
  switch (decisionType) {
    case 'card_fit':
      return 'exp-card-fit-v1'
    case 'abandonment':
      return 'exp-abandonment-assist-v1'
    case 'quality_guidance':
      return 'exp-quality-guidance-v1'
    case 'auto':
      return 'exp-ml-policy-v1'
    default:
      return null
  }
}

/**
 * Executes the full decision pipeline for a single request.
 *
 * Extension points (Requirement 12):
 *   - After tooltip: recommendationEngine?.enrich(result)
 *   - After pipeline: personalizationLayer?.apply(result, userProfile)
 *
 * @param {object} params
 * @param {string} params.requestId
 * @param {string} params.tenantId
 * @param {string} params.journey
 * @param {string} [params.sessionId]
 * @param {object} params.context
 * @param {string} [params.market]
 * @param {object} [params.userProfile]
 * @param {object} [params.fraudSignals]
 * @param {object} services
 * @param {object} services.aiClient
 * @param {object} services.configLoader
 * @param {object} [services.recommendationEngine]  - Extension point (Req 12.1)
 * @param {object} [services.personalizationLayer]  - Extension point (Req 12.4)
 * @returns {Promise<object>} PipelineResult
 */
async function runPipeline(params, services) {
  const {
    requestId,
    tenantId,
    journey,
    sessionId,
    context,
    market,
    userProfile,
    fraudSignals,
    scope: requestScope,
    phase,
    decision_type: decisionType,
  } = params
  const { aiClient, configLoader, recommendationEngine, personalizationLayer } = services
  const startMs = Date.now()
  const resolvedMarket =
    market ||
    context?.market ||
    context?.marketId ||
    null
  const builtFeatures = buildFeatures(context, fraudSignals, requestScope)

  const preAcqScope = requestScope || {
    type: 'PAGE',
    page: phase === 'pre_form' ? 'market-select' : 'journey',
  }

  const buildPreAcqResult = ({
    action,
    message,
    confidence,
    modelVersion = 'preacq-v1',
    metadata = {},
    experimentVariant = null,
    ruleId = null,
    topFactors = [],
    featureVersion = builtFeatures.featureVersion,
    shadow = null,
  }) => {
    const gate = applyConfidenceGate(action, confidence)
    return {
      action: gate.action,
      message: gate.suppressed ? '' : (message || ''),
      confidence: typeof confidence === 'number' ? confidence : 0.6,
      rule_id: ruleId,
      experiment_variant: experimentVariant,
      model_version: modelVersion,
      scope: preAcqScope,
      metadata: {
        ...metadata,
        topFactors: Array.isArray(topFactors) ? topFactors : [],
        featureVersion,
        confidenceBand: gate.confidenceBand,
        rawFeatures: builtFeatures.rawFeatures || {},
        derivedFeatures: builtFeatures.derivedFeatures || {},
        validation: builtFeatures.validation || { valid: true, errors: [], warnings: [] },
        suppressedBy: gate.suppressed ? 'low_confidence' : null,
        shadow: shadow || null,
        latencyMs: Date.now() - startMs,
      },
      latency_ms: Date.now() - startMs,
      drop_off_risk: null,
      drop_off_confidence: null,
      mlAction: action,
      latencyMs: Date.now() - startMs,
      _meta: { experimentId: null, tooltipKey: null, level: 'mild', features: [] },
    }
  }

  // Pre-acquisition routing tries ML policy first (when enabled/in-rollout),
  // then falls back to deterministic capability logic to avoid hard failures.
  if (decisionType === 'card_fit') {
    const [experimentsConfig, capabilitiesConfig] = await Promise.all([
      configLoader.get('experiments', tenantId),
      configLoader.get('capabilities', tenantId),
    ])
    const expResult = assignVariant(
      experimentsConfig.experiments || [],
      experimentIdForPreAcq('card_fit'),
      sessionId || ''
    )
    const policyDecision = await decideWithPolicy(
      {
        requestId,
        tenantId,
        journey,
        sessionId,
        context,
        market: resolvedMarket,
        scope: preAcqScope,
        phase: phase || 'pre_form',
        decisionType: 'card_fit',
        capabilitiesConfig,
      },
      { aiClient }
    )

    if (policyDecision.applied) {
      const cardFit = buildCardFitRecommendations({
        context,
        market: resolvedMarket,
        sessionId,
        mlResult: {
          confidence: policyDecision.confidence,
          model_version: policyDecision.modelVersion,
          top_factors: policyDecision.topFactors,
          shadow: policyDecision.shadow,
        },
        capabilitiesConfig,
      })
      return buildPreAcqResult({
        action: policyDecision.action,
        message: policyDecision.action === 'SHOW_CARD_FIT'
          ? cardFit.message
          : (policyDecision.message || ''),
        confidence: policyDecision.confidence,
        modelVersion: policyDecision.modelVersion || 'policy-v1',
        metadata: {
          cards: policyDecision.action === 'SHOW_CARD_FIT' ? cardFit.recommendations : [],
          source: 'ml_policy',
          personalization_level: cardFit.personalizationLevel,
          evidence_signals: cardFit.evidenceSignals,
          decision_type: 'card_fit',
          phase: phase || 'pre_form',
          selectedBy: policyDecision.selectedBy,
          exploration: policyDecision.exploration,
          alternativeScores: policyDecision.scoreBoard,
          expectedReward: policyDecision.expectedReward,
        },
        topFactors: policyDecision.topFactors || [],
        featureVersion: builtFeatures.featureVersion,
        shadow: policyDecision.shadow || null,
        experimentVariant: expResult.variant,
        ruleId: policyDecision.action === 'NO_ACTION' ? null : 'ml-policy-card-fit-v1',
      })
    }

    const mlCardFit = await aiClient.predict(requestId, {
      tenantId,
      journey,
      context,
      decision_type: 'card_fit',
      feature_version: builtFeatures.featureVersion,
      engineered_features: builtFeatures.featureMap,
      shadow_mode: Boolean(context?.shadow_mode),
    })
    const cardFit = buildCardFitRecommendations({
      context,
      market: resolvedMarket,
      sessionId,
      mlResult: mlCardFit,
      capabilitiesConfig,
    })

    return buildPreAcqResult({
      action: 'SHOW_CARD_FIT',
      message: cardFit.message,
      confidence: cardFit.confidence,
      modelVersion: mlCardFit?.error ? 'preacq-rules-v1' : (mlCardFit.model_version || 'preacq-v1'),
      metadata: {
        cards: cardFit.recommendations,
        source: cardFit.source,
        personalization_level: cardFit.personalizationLevel,
        evidence_signals: cardFit.evidenceSignals,
        decision_type: 'card_fit',
        phase: phase || 'pre_form',
      },
      topFactors: mlCardFit?.top_factors || [],
      featureVersion: mlCardFit?.feature_version || builtFeatures.featureVersion,
      shadow: mlCardFit?.shadow || null,
      experimentVariant: expResult.variant,
      ruleId: cardFit.source === 'rules_fallback' ? 'card-fit-rules-fallback' : 'card-fit-model-plus-rules',
    })
  }

  if (decisionType === 'abandonment') {
    const [experimentsConfig, capabilitiesConfig] = await Promise.all([
      configLoader.get('experiments', tenantId),
      configLoader.get('capabilities', tenantId),
    ])
    const expResult = assignVariant(
      experimentsConfig.experiments || [],
      experimentIdForPreAcq('abandonment'),
      sessionId || ''
    )
    const policyDecision = await decideWithPolicy(
      {
        requestId,
        tenantId,
        journey,
        sessionId,
        context,
        market: resolvedMarket,
        scope: preAcqScope,
        phase: phase || 'in_form',
        decisionType: 'abandonment',
        capabilitiesConfig,
      },
      { aiClient }
    )
    if (policyDecision.applied) {
      return buildPreAcqResult({
        action: policyDecision.action,
        message: policyDecision.message,
        confidence: policyDecision.confidence,
        modelVersion: policyDecision.modelVersion || 'policy-v1',
        metadata: {
          decision_type: 'abandonment',
          phase: phase || 'in_form',
          selectedBy: policyDecision.selectedBy,
          exploration: policyDecision.exploration,
          alternativeScores: policyDecision.scoreBoard,
          expectedReward: policyDecision.expectedReward,
        },
        topFactors: policyDecision.topFactors || [],
        featureVersion: builtFeatures.featureVersion,
        shadow: policyDecision.shadow || null,
        experimentVariant: expResult.variant,
        ruleId: policyDecision.action === 'NO_ACTION' ? null : 'ml-policy-abandonment-v1',
      })
    }

    const result = evaluateAbandonment(context, capabilitiesConfig)
    return buildPreAcqResult({
      action: result.action,
      message: result.message,
      confidence: result.confidence,
      metadata: {
        ...(result.metadata || {}),
        decision_type: 'abandonment',
        phase: phase || 'in_form',
      },
      experimentVariant: expResult.variant,
      ruleId: result.action === 'NO_ACTION' ? null : 'abandonment-risk-v1',
    })
  }

  if (decisionType === 'quality_guidance') {
    const [experimentsConfig, capabilitiesConfig] = await Promise.all([
      configLoader.get('experiments', tenantId),
      configLoader.get('capabilities', tenantId),
    ])
    const expResult = assignVariant(
      experimentsConfig.experiments || [],
      experimentIdForPreAcq('quality_guidance'),
      sessionId || ''
    )
    const policyDecision = await decideWithPolicy(
      {
        requestId,
        tenantId,
        journey,
        sessionId,
        context,
        market: resolvedMarket,
        scope: preAcqScope,
        phase: phase || 'in_form',
        decisionType: 'quality_guidance',
        capabilitiesConfig,
      },
      { aiClient }
    )
    if (policyDecision.applied) {
      return buildPreAcqResult({
        action: policyDecision.action,
        message: policyDecision.message,
        confidence: policyDecision.confidence,
        modelVersion: policyDecision.modelVersion || 'policy-v1',
        metadata: {
          decision_type: 'quality_guidance',
          phase: phase || 'in_form',
          selectedBy: policyDecision.selectedBy,
          exploration: policyDecision.exploration,
          alternativeScores: policyDecision.scoreBoard,
          expectedReward: policyDecision.expectedReward,
        },
        topFactors: policyDecision.topFactors || [],
        featureVersion: builtFeatures.featureVersion,
        shadow: policyDecision.shadow || null,
        experimentVariant: expResult.variant,
        ruleId: policyDecision.action === 'NO_ACTION' ? null : 'ml-policy-quality-guidance-v1',
      })
    }

    const result = evaluateQualityGuidance(context, capabilitiesConfig)
    return buildPreAcqResult({
      action: result.action,
      message: result.message,
      confidence: result.confidence,
      metadata: {
        ...(result.metadata || {}),
        decision_type: 'quality_guidance',
        phase: phase || 'in_form',
      },
      experimentVariant: expResult.variant,
      ruleId: result.action === 'NO_ACTION' ? null : 'quality-guidance-v1',
    })
  }

  if (decisionType === 'auto') {
    // Auto mode arbitrates across in-form capabilities.
    // ML policy decides first; deterministic priority order is the safe fallback.
    const [experimentsConfig, capabilitiesConfig] = await Promise.all([
      configLoader.get('experiments', tenantId),
      configLoader.get('capabilities', tenantId),
    ])
    const policyDecision = await decideWithPolicy(
      {
        requestId,
        tenantId,
        journey,
        sessionId,
        context,
        market: resolvedMarket,
        scope: preAcqScope,
        phase: phase || 'in_form',
        decisionType: 'auto',
        capabilitiesConfig,
      },
      { aiClient }
    )
    if (policyDecision.applied) {
      const expResult = assignVariant(
        experimentsConfig.experiments || [],
        experimentIdForPreAcq('auto'),
        sessionId || ''
      )
      return buildPreAcqResult({
        action: policyDecision.action,
        message: policyDecision.message,
        confidence: policyDecision.confidence,
        modelVersion: policyDecision.modelVersion || 'policy-v1',
        metadata: {
          decision_type: 'auto',
          phase: phase || 'in_form',
          selectedBy: policyDecision.selectedBy,
          exploration: policyDecision.exploration,
          alternativeScores: policyDecision.scoreBoard,
          expectedReward: policyDecision.expectedReward,
        },
        topFactors: policyDecision.topFactors || [],
        featureVersion: builtFeatures.featureVersion,
        shadow: policyDecision.shadow || null,
        experimentVariant: expResult.variant,
        ruleId: policyDecision.action === 'NO_ACTION' ? null : 'ml-policy-auto-v1',
      })
    }

    const order = resolvePriorityOrder(capabilitiesConfig)
    const candidates = {
      ABANDONMENT: {
        decisionType: 'abandonment',
        ruleId: 'abandonment-risk-v1',
        experimentId: 'exp-abandonment-assist-v1',
        result: evaluateAbandonment(context, capabilitiesConfig),
      },
      QUALITY_GUIDANCE: {
        decisionType: 'quality_guidance',
        ruleId: 'quality-guidance-v1',
        experimentId: 'exp-quality-guidance-v1',
        result: evaluateQualityGuidance(context, capabilitiesConfig),
      },
    }

    let chosen = null
    for (const key of order) {
      const candidate = candidates[key]
      if (!candidate) continue
      if (candidate.result.action !== 'NO_ACTION') {
        chosen = candidate
        break
      }
      if (!chosen) chosen = candidate
    }
    if (!chosen) chosen = candidates.ABANDONMENT

    const expResult = assignVariant(experimentsConfig.experiments || [], chosen.experimentId, sessionId || '')
    return buildPreAcqResult({
      action: chosen.result.action,
      message: chosen.result.message,
      confidence: chosen.result.confidence,
      metadata: {
        ...(chosen.result.metadata || {}),
        decision_type: chosen.decisionType,
        phase: phase || 'in_form',
        priority_order: order,
      },
      experimentVariant: expResult.variant,
      ruleId: chosen.result.action === 'NO_ACTION' ? null : chosen.ruleId,
    })
  }

  // Stage 2: Call ML model
  const mlResult = await aiClient.predict(requestId, {
    tenantId,
    journey,
    context,
    decision_type: decisionType || null,
    feature_version: builtFeatures.featureVersion,
    engineered_features: builtFeatures.featureMap,
    shadow_mode: Boolean(context?.shadow_mode),
  })
  if (mlResult.error) {
    throw Object.assign(new Error('AI service unavailable'), { code: 'AI_UNAVAILABLE' })
  }

  // Stage 3: Load configs for tenant
  const [rulesConfig, tooltipsConfig, experimentsConfig, capabilitiesConfig] = await Promise.all([
    configLoader.get('rules', tenantId),
    configLoader.get('tooltips', tenantId),
    configLoader.get('experiments', tenantId),
    configLoader.get('capabilities', tenantId),
  ])

  // Stage 4: Evaluate rules — scope is enforced inside evaluateRules
  const ruleResult = evaluateRules(rulesConfig.rules || [], tenantId, journey, context, mlResult, requestScope)

  // Stage 5: Determine final action
  const ruleApplied = shouldApplyRuleAsGuardrail(ruleResult, capabilitiesConfig)
  const confidenceGate = applyConfidenceGate(ruleApplied ? ruleResult.action : mlResult.action, mlResult.confidence)
  const finalAction = confidenceGate.action

  // Stage 6: Assign experiment variant
  let experimentVariant = null
  let experimentId = null
  if (ruleApplied && ruleResult.metadata?.experimentId) {
    experimentId = ruleResult.metadata.experimentId
    const expResult = assignVariant(experimentsConfig.experiments || [], experimentId, sessionId || '')
    experimentVariant = expResult.variant
  }

  // Stage 7: Resolve tooltip message
  const tooltipSvc = createTooltipService({ config: tooltipsConfig })
  const tooltipKey = ruleApplied ? ruleResult.metadata?.tooltipKey : null
  const level = ruleApplied ? (ruleResult.metadata?.level || 'mild') : 'mild'
  const resolvedScope = ruleApplied
    ? (ruleResult.scope || requestScope || { type: 'GLOBAL' })
    : (requestScope || { type: 'GLOBAL' })
  let message = mlResult.message || ''
  if (tooltipKey) {
    message = tooltipSvc.resolve(tooltipKey, resolvedMarket, level, resolvedScope) || message
  }
  if (confidenceGate.suppressed) {
    message = ''
  }

  // Build result — scope from matched rule is included in response
  let result = {
    action: finalAction,
    message,
    confidence: mlResult.confidence,
    rule_id: ruleApplied ? ruleResult.rule_id : null,
    experiment_variant: experimentVariant,
    model_version: mlResult.model_version,
    scope: resolvedScope,
    metadata: {
      ...(ruleApplied ? (ruleResult.metadata || {}) : {}),
      ruleMatched: Boolean(ruleResult.matched),
      guardrailApplied: ruleApplied,
      tooltipKey: tooltipKey || null,
      topFactors: mlResult.top_factors || [],
      featureVersion: mlResult.feature_version || builtFeatures.featureVersion,
      confidenceBand: confidenceGate.confidenceBand,
      rawFeatures: builtFeatures.rawFeatures || {},
      derivedFeatures: builtFeatures.derivedFeatures || {},
      validation: builtFeatures.validation || { valid: true, errors: [], warnings: [] },
      suppressedBy: confidenceGate.suppressed ? 'low_confidence' : null,
      shadow: mlResult.shadow || null,
      latencyMs: Date.now() - startMs,
    },
    latency_ms: Date.now() - startMs,
    drop_off_risk: mlResult.drop_off_risk ?? null,
    drop_off_confidence: mlResult.drop_off_confidence ?? null,
    mlAction: mlResult.action,
    latencyMs: Date.now() - startMs,
    _meta: { experimentId, tooltipKey, level, features: builtFeatures.features },
  }

  // Extension point: Recommendation Engine (Req 12.1)
  if (recommendationEngine?.enrich) result = await recommendationEngine.enrich(result)

  // Extension point: Personalization Layer (Req 12.4)
  if (personalizationLayer?.apply && userProfile) result = await personalizationLayer.apply(result, userProfile)

  return result
}

module.exports = { runPipeline }
