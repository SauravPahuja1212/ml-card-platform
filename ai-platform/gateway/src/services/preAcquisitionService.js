'use strict'

// Feature: ai-pre-acquisition-adapter
// Implements card-fit, abandonment prevention, and quality guidance heuristics.

const DEFAULT_CAPABILITIES = {
  priority_order: ['CARD_FIT', 'ABANDONMENT', 'QUALITY_GUIDANCE'],
  attention_budget: {
    maxInterventionsPerSession: 3,
    cooldownMs: 8000,
  },
  card_fit: {
    intentBuckets: ['travel', 'cashback', 'premium'],
    confidence: {
      min: 0.55,
      max: 0.95,
      default: 0.74,
      deltaPerRank: 0.08,
    },
    bucketReasons: {
      travel: ['High match for travel rewards', 'Strong value on flights and hotel benefits'],
      cashback: ['Best fit for everyday spend', 'Simple rewards with predictable value'],
      premium: ['Premium benefits and protections', 'Good fit for high-intent card seekers'],
    },
  },
  abandonment: {
    weights: {
      time_spent: 0.45,
      backspaces: 0.2,
      errors: 0.2,
      focus_vs_keystrokes: 0.15,
    },
    normalization: {
      time_spent: 14000,
      backspaces: 16,
      errors: 5,
      focus_vs_keystrokes: 12,
    },
    thresholds: {
      save_resume: 0.72,
      nudge: 0.6,
    },
    policy: {
      save_resume: {
        minSessionAgeMs: 20000,
        minProgressRatio: 0.55,
        minStepIndex: 3,
        minFieldsTouched: 3,
      },
      nudge: {
        minSessionAgeMs: 8000,
        minProgressRatio: 0.2,
        minStepIndex: 2,
        minFieldsTouched: 1,
      },
    },
    messages: {
      save_resume: 'Need a break? Save now and continue your application anytime.',
      nudge: 'You are close to completion. Keep going for a faster decision.',
    },
  },
  quality_guidance: {
    weights: {
      errors: 0.35,
      backspace_ratio: 0.65,
    },
    thresholds: {
      hint: 0.35,
    },
    policy: {
      hint: {
        minSessionAgeMs: 3000,
        minKeystrokes: 2,
      },
    },
    messages: {
      hint: 'Quick check: ensure your details match official records to avoid delays.',
    },
  },
};

function hashString(input) {
  let h = 2166136261;
  const str = String(input || '');
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
  }
  return Math.abs(h >>> 0);
}

function normalizeMarket(market) {
  if (!market) return 'US';
  const value = String(market).toUpperCase();
  if (value.includes('IN')) return 'IN';
  if (value.includes('UK') || value.includes('GB')) return 'UK';
  return 'US';
}

function cardCatalogForMarket(market, capabilitiesConfig) {
  const m = normalizeMarket(market);
  const markets = capabilitiesConfig?.card_fit?.markets;
  if (markets && typeof markets === 'object') {
    const fromConfig = markets[m] || markets.US;
    if (fromConfig) return fromConfig;
  }

  if (m === 'UK') {
    return {
      travel: [
        { cardId: 'uk-platinum-travel', name: 'American Express Platinum UK' },
        { cardId: 'uk-gold-rewards', name: 'American Express Preferred Rewards Gold' },
      ],
      cashback: [
        { cardId: 'uk-platinum-cashback', name: 'Platinum Cashback Everyday Card' },
        { cardId: 'uk-cashback-credit', name: 'Platinum Cashback Credit Card' },
      ],
      premium: [
        { cardId: 'uk-platinum-travel', name: 'American Express Platinum UK' },
        { cardId: 'uk-ba-premium-plus', name: 'British Airways American Express Premium Plus' },
      ],
    };
  }
  if (m === 'IN') {
    return {
      travel: [
        { cardId: 'in-platinum-travel', name: 'American Express Platinum Travel Card' },
        { cardId: 'in-gold-charge', name: 'American Express Gold Charge Card' },
      ],
      cashback: [
        { cardId: 'in-smartearn', name: 'American Express SmartEarn Credit Card' },
        { cardId: 'in-mrcc', name: 'American Express Membership Rewards Credit Card' },
      ],
      premium: [
        { cardId: 'in-platinum-charge', name: 'American Express Platinum Charge Card' },
        { cardId: 'in-platinum-reserve', name: 'American Express Platinum Reserve' },
      ],
    };
  }
  return {
    travel: [
      { cardId: 'us-platinum', name: 'The Platinum Card' },
      { cardId: 'us-green', name: 'American Express Green Card' },
    ],
    cashback: [
      { cardId: 'us-blue-cash-preferred', name: 'Blue Cash Preferred Card' },
      { cardId: 'us-blue-cash-everyday', name: 'Blue Cash Everyday Card' },
    ],
    premium: [
      { cardId: 'us-platinum', name: 'The Platinum Card' },
      { cardId: 'us-gold', name: 'American Express Gold Card' },
    ],
  };
}

function inferIntentBucket({ context, sessionId, capabilitiesConfig }) {
  const explicit =
    context?.preferred_rewards ||
    context?.reward_preference ||
    context?.intent ||
    null;
  if (explicit) {
    const v = String(explicit).toLowerCase();
    if (v.includes('travel')) return 'travel';
    if (v.includes('cash') || v.includes('everyday')) return 'cashback';
    if (v.includes('premium') || v.includes('luxury')) return 'premium';
  }
  const buckets = capabilitiesConfig?.card_fit?.intentBuckets || DEFAULT_CAPABILITIES.card_fit.intentBuckets;
  const safeBuckets = Array.isArray(buckets) && buckets.length > 0 ? buckets : DEFAULT_CAPABILITIES.card_fit.intentBuckets;
  const hash = hashString(sessionId || 'card-fit-default');
  return safeBuckets[hash % safeBuckets.length];
}

function buildReasons(bucket, capabilitiesConfig) {
  const reasonsFromConfig = capabilitiesConfig?.card_fit?.bucketReasons?.[bucket];
  if (Array.isArray(reasonsFromConfig) && reasonsFromConfig.length > 0) return reasonsFromConfig;
  return DEFAULT_CAPABILITIES.card_fit.bucketReasons[bucket] || DEFAULT_CAPABILITIES.card_fit.bucketReasons.premium;
}

function collectCardFitEvidenceSignals(context = {}) {
  const signals = [];
  const mapping = [
    ['reward_preference', context.reward_preference],
    ['preferred_rewards', context.preferred_rewards],
    ['intent', context.intent],
    ['travel_frequency', context.travel_frequency],
    ['spend_priority', context.spend_priority],
  ];
  for (const [name, value] of mapping) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' && value.trim().length === 0) continue;
    signals.push(name);
  }
  return Array.from(new Set(signals));
}

function cardFitMessageForLevel(level) {
  if (level === 'personalized') {
    return 'Top card matches for your selected preferences.';
  }
  if (level === 'segment') {
    return 'Popular card options customers like you often choose.';
  }
  return 'Compare these card options to find your best fit.';
}

function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function deriveJourneyStage(progressRatio) {
  if (progressRatio < 0.34) return 'early';
  if (progressRatio < 0.75) return 'mid';
  return 'late';
}

function meetsPolicy(context, policy) {
  if (!policy) return true;
  const sessionAgeMs = toNumber(context?.session_age_ms);
  const progressRatio = toNumber(context?.progress_ratio);
  const stepIndex = toNumber(context?.step_index, 1);
  const fieldsTouched = toNumber(context?.fields_touched);
  const keystrokes = toNumber(context?.keystrokes);

  if (policy.minSessionAgeMs !== undefined && sessionAgeMs < policy.minSessionAgeMs) return false;
  if (policy.minProgressRatio !== undefined && progressRatio < policy.minProgressRatio) return false;
  if (policy.minStepIndex !== undefined && stepIndex < policy.minStepIndex) return false;
  if (policy.minFieldsTouched !== undefined && fieldsTouched < policy.minFieldsTouched) return false;
  if (policy.minKeystrokes !== undefined && keystrokes < policy.minKeystrokes) return false;
  return true;
}

function buildCardFitRecommendations({ context, market, sessionId, mlResult, capabilitiesConfig }) {
  const bucket = inferIntentBucket({ context, sessionId, capabilitiesConfig });
  const cardsByBucket = cardCatalogForMarket(market, capabilitiesConfig);
  const cards = cardsByBucket[bucket] || cardsByBucket.premium || [];
  const evidenceSignals = collectCardFitEvidenceSignals(context || {});
  const personalizationLevel = evidenceSignals.length > 0
    ? 'personalized'
    : (sessionId ? 'segment' : 'generic');

  const confidenceConfig = {
    ...DEFAULT_CAPABILITIES.card_fit.confidence,
    ...(capabilitiesConfig?.card_fit?.confidence || {}),
  };
  const baseConfidence =
    typeof mlResult?.confidence === 'number'
      ? mlResult.confidence
      : confidenceConfig.default;
  const reasons = buildReasons(bucket, capabilitiesConfig);
  return {
    confidence: Math.max(confidenceConfig.min, Math.min(confidenceConfig.max, baseConfidence)),
    personalizationLevel,
    evidenceSignals,
    message: cardFitMessageForLevel(personalizationLevel),
    recommendations: cards.map((card, index) => ({
      ...card,
      score: Math.max(0.5, Math.min(0.99, baseConfidence - index * confidenceConfig.deltaPerRank)),
      reasons: [...reasons],
    })),
    source: mlResult?.error ? 'rules_fallback' : 'model_plus_rules',
  };
}

function evaluateAbandonment(context, capabilitiesConfig) {
  const config = capabilitiesConfig?.abandonment || {};
  const attention = {
    ...DEFAULT_CAPABILITIES.attention_budget,
    ...(capabilitiesConfig?.attention_budget || {}),
  };
  const weights = { ...DEFAULT_CAPABILITIES.abandonment.weights, ...(config.weights || {}) };
  const normalization = { ...DEFAULT_CAPABILITIES.abandonment.normalization, ...(config.normalization || {}) };
  const thresholds = { ...DEFAULT_CAPABILITIES.abandonment.thresholds, ...(config.thresholds || {}) };
  const policy = {
    ...DEFAULT_CAPABILITIES.abandonment.policy,
    ...(config.policy || {}),
    save_resume: {
      ...DEFAULT_CAPABILITIES.abandonment.policy.save_resume,
      ...((config.policy || {}).save_resume || {}),
    },
    nudge: {
      ...DEFAULT_CAPABILITIES.abandonment.policy.nudge,
      ...((config.policy || {}).nudge || {}),
    },
  };
  const messages = { ...DEFAULT_CAPABILITIES.abandonment.messages, ...(config.messages || {}) };

  const timeSpent = Number(context?.time_spent || 0);
  const keystrokes = Number(context?.keystrokes || 0);
  const backspaces = Number(context?.backspaces || 0);
  const focusCount = Number(context?.focus_count || 0);
  const errors = Number(context?.errors || 0);

  const score = Math.max(0, Math.min(1,
    (timeSpent / normalization.time_spent) * weights.time_spent +
    (backspaces / normalization.backspaces) * weights.backspaces +
    (errors / normalization.errors) * weights.errors +
    Math.max(0, (focusCount - keystrokes) / normalization.focus_vs_keystrokes) * weights.focus_vs_keystrokes
  ));

  const progressRatio = toNumber(context?.progress_ratio);
  const stepIndex = toNumber(context?.step_index, 1);
  const sessionAgeMs = toNumber(context?.session_age_ms);
  const fieldsTouched = toNumber(context?.fields_touched);
  const keystrokesSeen = toNumber(context?.keystrokes);
  const stage = deriveJourneyStage(progressRatio);
  const saveResumeEligible = meetsPolicy(context, policy.save_resume);
  const nudgeEligible = meetsPolicy(context, policy.nudge);
  const interventionsShown = toNumber(context?.interventions_shown, 0);
  const msSinceLastIntervention = toNumber(context?.ms_since_last_intervention, Number.POSITIVE_INFINITY);

  if (interventionsShown >= attention.maxInterventionsPerSession) {
    return {
      action: 'NO_ACTION',
      message: '',
      confidence: Math.max(0.5, 1 - score),
      metadata: { riskScore: score, stage, policy: 'blocked_attention_budget' },
    };
  }
  if (msSinceLastIntervention < attention.cooldownMs) {
    return {
      action: 'NO_ACTION',
      message: '',
      confidence: Math.max(0.5, 1 - score),
      metadata: { riskScore: score, stage, policy: 'blocked_cooldown' },
    };
  }

  // Do not show abandonment interventions in the first moments of the journey.
  if (stepIndex <= 1 || sessionAgeMs < 12000 || fieldsTouched < 2 || keystrokesSeen < 2) {
    return {
      action: 'NO_ACTION',
      message: '',
      confidence: Math.max(0.5, 1 - score),
      metadata: { riskScore: score, stage, policy: 'early_stage_suppression' },
    };
  }

  if (score >= thresholds.save_resume && saveResumeEligible) {
    return {
      action: 'SHOW_SAVE_RESUME',
      message: messages.save_resume,
      confidence: Math.max(0.65, score),
      metadata: { riskScore: score, stage, policy: 'save_resume' },
    };
  }
  if (score >= thresholds.nudge && nudgeEligible) {
    return {
      action: 'SHOW_NUDGE',
      message: messages.nudge,
      confidence: Math.max(0.58, score),
      metadata: { riskScore: score, stage, policy: 'nudge' },
    };
  }
  return {
    action: 'NO_ACTION',
    message: '',
    confidence: Math.max(0.5, 1 - score),
    metadata: { riskScore: score, stage, policy: 'blocked_or_low_risk' },
  };
}

function evaluateQualityGuidance(context, capabilitiesConfig) {
  const config = capabilitiesConfig?.quality_guidance || {};
  const attention = {
    ...DEFAULT_CAPABILITIES.attention_budget,
    ...(capabilitiesConfig?.attention_budget || {}),
  };
  const weights = { ...DEFAULT_CAPABILITIES.quality_guidance.weights, ...(config.weights || {}) };
  const thresholds = { ...DEFAULT_CAPABILITIES.quality_guidance.thresholds, ...(config.thresholds || {}) };
  const policy = {
    ...DEFAULT_CAPABILITIES.quality_guidance.policy,
    ...(config.policy || {}),
    hint: {
      ...DEFAULT_CAPABILITIES.quality_guidance.policy.hint,
      ...((config.policy || {}).hint || {}),
    },
  };
  const messages = { ...DEFAULT_CAPABILITIES.quality_guidance.messages, ...(config.messages || {}) };

  const errors = Number(context?.errors || 0);
  const keystrokes = Number(context?.keystrokes || 0);
  const backspaces = Number(context?.backspaces || 0);
  const ratio = keystrokes > 0 ? backspaces / keystrokes : 0;
  const score = Math.max(0, Math.min(1, errors * weights.errors + ratio * weights.backspace_ratio));
  const progressRatio = toNumber(context?.progress_ratio);
  const stage = deriveJourneyStage(progressRatio);
  const hintEligible = meetsPolicy(context, policy.hint);
  const interventionsShown = toNumber(context?.interventions_shown, 0);
  const msSinceLastIntervention = toNumber(context?.ms_since_last_intervention, Number.POSITIVE_INFINITY);

  if (interventionsShown >= attention.maxInterventionsPerSession) {
    return {
      action: 'NO_ACTION',
      message: '',
      confidence: Math.max(0.5, 1 - score),
      metadata: { qualityScore: score, stage, policy: 'blocked_attention_budget' },
    };
  }
  if (msSinceLastIntervention < attention.cooldownMs) {
    return {
      action: 'NO_ACTION',
      message: '',
      confidence: Math.max(0.5, 1 - score),
      metadata: { qualityScore: score, stage, policy: 'blocked_cooldown' },
    };
  }

  // Make early-stage guidance easier to trigger, but still policy-gated.
  const stageAdjustedThreshold =
    stage === 'early' ? Math.max(0.25, thresholds.hint - 0.08) :
    stage === 'mid' ? thresholds.hint :
    Math.min(0.5, thresholds.hint + 0.05);

  if (score >= stageAdjustedThreshold && hintEligible) {
    return {
      action: 'SHOW_QUALITY_HINT',
      message: messages.hint,
      confidence: Math.max(0.56, score),
      metadata: { qualityScore: score, stage, policy: 'hint' },
    };
  }

  return {
    action: 'NO_ACTION',
    message: '',
    confidence: Math.max(0.5, 1 - score),
    metadata: { qualityScore: score, stage, policy: 'blocked_or_low_quality_risk' },
  };
}

module.exports = {
  buildCardFitRecommendations,
  evaluateAbandonment,
  evaluateQualityGuidance,
}
