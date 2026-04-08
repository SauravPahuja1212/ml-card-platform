import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAIDecision, useAISession } from './hooks';
import type {
  BehavioralMetrics,
  DecisionPhase,
  DecisionResponse,
  DecisionScope,
  DecisionType,
} from './types';

export interface AdapterFeatureToggle {
  enabled?: boolean;
  experimentId?: string;
  modelVersion?: string;
}

export interface JourneyAdapterConfig {
  enabled?: boolean;
  features?: {
    card_fit?: AdapterFeatureToggle;
    abandonment?: AdapterFeatureToggle;
    quality_guidance?: AdapterFeatureToggle;
  };
  requests?: {
    card_fit?: Partial<AdapterRequestConfig>;
    abandonment?: Partial<AdapterRequestConfig>;
    quality_guidance?: Partial<AdapterRequestConfig>;
  };
  thresholds?: {
    interactionWindowMs?: number;
    minSessionAgeMs?: number;
    minFieldsTouched?: number;
    minActivityScore?: number;
    idleRefreshMs?: number;
  };
  cooldowns?: {
    hintMs?: number;
  };
}

export interface AdapterRequestConfig {
  fieldId: string;
  phase: DecisionPhase;
  decision_type: DecisionType;
  scope: DecisionScope;
  triggerStage: DecisionPhase;
  triggerLocation?: string;
  triggerEvent?: string;
}

export interface AdapterRuntimeContext {
  stage?: DecisionPhase;
  locationKey?: string;
  extraContext?: Record<string, unknown>;
}

export interface CardFitRecommendation {
  cardId: string;
  name: string;
  score: number;
  reasons: string[];
}

export interface JourneyAdapterState {
  cardFitDecision: DecisionResponse | null;
  inFormDecision: DecisionResponse | null;
  cardRecommendations: CardFitRecommendation[];
}

const ZERO_METRICS: BehavioralMetrics = {
  time_spent: 0,
  keystrokes: 0,
  backspaces: 0,
  focus_count: 0,
  errors: 0,
};

// Adapter only surfaces progressive, dismissible in-form actions.
const ACTIONABLE_IN_FORM_ACTIONS = new Set(['SHOW_SAVE_RESUME', 'SHOW_QUALITY_HINT', 'SHOW_NUDGE']);
type ConcreteDecisionType = Exclude<DecisionType, 'auto'>;

function isFeatureEnabled(feature?: AdapterFeatureToggle): boolean {
  return feature?.enabled === true;
}

function aggregateMetrics(
  fieldMetrics: Record<string, unknown> | undefined
): BehavioralMetrics {
  if (!fieldMetrics) return { ...ZERO_METRICS };
  const values = Object.values(fieldMetrics);
  return values.reduce<BehavioralMetrics>((acc, item) => {
    const metrics = (item as { metrics?: Partial<BehavioralMetrics> } | null)?.metrics ?? {};
    return {
      time_spent: acc.time_spent + Number(metrics.time_spent || 0),
      keystrokes: acc.keystrokes + Number(metrics.keystrokes || 0),
      backspaces: acc.backspaces + Number(metrics.backspaces || 0),
      focus_count: acc.focus_count + Number(metrics.focus_count || 0),
      errors: Number(acc.errors || 0) + Number(metrics.errors || 0),
    };
  }, { ...ZERO_METRICS });
}

function extractCardRecommendations(decision: DecisionResponse | null): CardFitRecommendation[] {
  const cards = decision?.metadata?.cards;
  if (!Array.isArray(cards)) return [];
  return cards
    .filter((c) => c && typeof c === 'object')
    .map((c) => {
      const card = c as Record<string, unknown>;
      return {
        cardId: String(card.cardId || ''),
        name: String(card.name || ''),
        score: Number(card.score || 0),
        reasons: Array.isArray(card.reasons) ? card.reasons.map((r) => String(r)) : [],
      };
    })
    .filter((c) => Boolean(c.cardId) && Boolean(c.name));
}

const DEFAULT_REQUESTS: Record<ConcreteDecisionType, AdapterRequestConfig> = {
  card_fit: {
    fieldId: 'journey-card-fit',
    phase: 'pre_form',
    decision_type: 'card_fit',
    scope: { type: 'PAGE', page: 'market-select' },
    triggerStage: 'pre_form',
    triggerLocation: 'market-select',
    triggerEvent: 'journey_entry',
  },
  abandonment: {
    fieldId: 'journey-abandonment',
    phase: 'in_form',
    decision_type: 'abandonment',
    scope: { type: 'PAGE', page: 'journey' },
    triggerStage: 'in_form',
    triggerLocation: 'journey',
  },
  quality_guidance: {
    fieldId: 'journey-quality-guidance',
    phase: 'in_form',
    decision_type: 'quality_guidance',
    scope: { type: 'PAGE', page: 'journey' },
    triggerStage: 'in_form',
    triggerLocation: 'journey',
  },
};

function mergeRequestConfig(
  base: AdapterRequestConfig,
  override?: Partial<AdapterRequestConfig>
): AdapterRequestConfig {
  if (!override) return base;
  return {
    ...base,
    ...override,
    scope: { ...base.scope, ...(override.scope || {}) },
  };
}

function shouldTrigger(config: AdapterRequestConfig, runtime: AdapterRuntimeContext): boolean {
  if (runtime.stage && config.triggerStage !== runtime.stage) return false;
  if (config.triggerLocation && runtime.locationKey && config.triggerLocation !== runtime.locationKey) {
    return false;
  }
  return true;
}

function sameDecision(a: DecisionResponse | null, b: DecisionResponse | null): boolean {
  if (!a || !b) return a === b;
  return (
    a.action === b.action &&
    a.message === b.message &&
    a.rule_id === b.rule_id &&
    a.experiment_variant === b.experiment_variant &&
    a.scope?.type === b.scope?.type &&
    a.scope?.field === b.scope?.field &&
    a.scope?.section === b.scope?.section &&
    a.scope?.page === b.scope?.page
  );
}

function stableSerialize(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableSerialize(item)).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableSerialize(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

export function useAIJourneyAdapter(params: {
  screen?: string;
  currentStep?: number;
  marketId?: string | null;
  fieldMetrics?: Record<string, unknown>;
  config?: JourneyAdapterConfig;
  runtime?: AdapterRuntimeContext;
}) {
  const { screen, currentStep = 1, marketId, fieldMetrics, config, runtime } = params;
  const { enabled: aiSessionEnabled, sessionId } = useAISession();
  const { getDecision } = useAIDecision();

  const [state, setState] = useState<JourneyAdapterState>({
    cardFitDecision: null,
    inFormDecision: null,
    cardRecommendations: [],
  });

  const cardFitRequestKeyRef = useRef<string>('');
  const nextInFormHintEligibleAtRef = useRef<number>(0);
  const fieldMetricsRef = useRef<Record<string, unknown> | undefined>(fieldMetrics);
  const sessionStartedAtRef = useRef<number>(Date.now());
  const lastInFormSignatureRef = useRef<string>('');
  const lastInFormRequestAtRef = useRef<number>(0);
  const inFormRequestInFlightRef = useRef<boolean>(false);

  const cardFitEnabled = isFeatureEnabled(config?.features?.card_fit);
  const abandonmentEnabled = isFeatureEnabled(config?.features?.abandonment);
  const qualityGuidanceEnabled = isFeatureEnabled(config?.features?.quality_guidance);
  const adapterEnabled = aiSessionEnabled && config?.enabled !== false && (cardFitEnabled || abandonmentEnabled || qualityGuidanceEnabled);

  const interactionWindowMs = config?.thresholds?.interactionWindowMs ?? 8000;
  const minSessionAgeMs = config?.thresholds?.minSessionAgeMs ?? 5000;
  const minFieldsTouched = Math.max(0, config?.thresholds?.minFieldsTouched ?? 1);
  const minActivityScore = config?.thresholds?.minActivityScore ?? 1200;
  const idleRefreshMs = Math.max(interactionWindowMs, config?.thresholds?.idleRefreshMs ?? 30000);
  const hintCooldownMs = config?.cooldowns?.hintMs ?? 2500;
  const fallbackStage: DecisionPhase =
    (runtime?.stage) ||
    (screen === 'journey' && currentStep === 1 ? 'pre_form' : 'in_form');
  const fallbackLocation = runtime?.locationKey || (fallbackStage === 'pre_form' ? 'market-select' : 'journey');
  const runtimeExtraContextSerialized = stableSerialize(runtime?.extraContext || {});
  const runtimeExtraContext = useMemo(
    () => (runtime?.extraContext ? { ...runtime.extraContext } : {}),
    [runtimeExtraContextSerialized]
  );

  const cardFitRequestConfig = useMemo(
    () => mergeRequestConfig(DEFAULT_REQUESTS.card_fit, config?.requests?.card_fit),
    [config?.requests?.card_fit]
  );
  const abandonmentRequestConfig = useMemo(
    () => mergeRequestConfig(DEFAULT_REQUESTS.abandonment, config?.requests?.abandonment),
    [config?.requests?.abandonment]
  );
  const qualityRequestConfig = useMemo(
    () => mergeRequestConfig(DEFAULT_REQUESTS.quality_guidance, config?.requests?.quality_guidance),
    [config?.requests?.quality_guidance]
  );

  useEffect(() => {
    fieldMetricsRef.current = fieldMetrics;
  }, [fieldMetrics]);

  useEffect(() => {
    sessionStartedAtRef.current = Date.now();
    nextInFormHintEligibleAtRef.current = 0;
  }, [sessionId, marketId]);

  const requestCardFit = useCallback(async () => {
    if (!adapterEnabled || !cardFitEnabled) return null;
    if (!shouldTrigger(cardFitRequestConfig, { stage: fallbackStage, locationKey: fallbackLocation })) {
      return null;
    }

    const runtimeContextKey = runtimeExtraContextSerialized;
    const requestKey = `${sessionId}:${marketId || 'unknown'}:${cardFitRequestConfig.triggerStage}:${cardFitRequestConfig.triggerLocation || '*'}:${runtimeContextKey}`;
    if (cardFitRequestKeyRef.current === requestKey) return null;
    cardFitRequestKeyRef.current = requestKey;

    const decision = await getDecision(cardFitRequestConfig.fieldId, { ...ZERO_METRICS }, {
      force: true,
      scope: cardFitRequestConfig.scope,
      phase: cardFitRequestConfig.phase,
      decision_type: cardFitRequestConfig.decision_type,
      extraContext: {
        market: marketId || undefined,
        marketId: marketId || undefined,
        trigger: cardFitRequestConfig.triggerEvent || 'journey_entry',
        ...runtimeExtraContext,
      },
    });

    if (!decision || decision.action !== 'SHOW_CARD_FIT') return null;
    const cards = extractCardRecommendations(decision);
    setState((prev) => ({
      ...prev,
      cardFitDecision: decision,
      cardRecommendations: cards,
    }));
    return decision;
  }, [
    adapterEnabled,
    cardFitEnabled,
    marketId,
    getDecision,
    sessionId,
    cardFitRequestConfig,
    fallbackStage,
    fallbackLocation,
    runtimeExtraContext,
    runtimeExtraContextSerialized,
  ]);

  const dismissInFormDecision = useCallback(() => {
    setState((prev) => ({ ...prev, inFormDecision: null }));
    nextInFormHintEligibleAtRef.current = Date.now() + hintCooldownMs;
  }, [hintCooldownMs]);

  useEffect(() => {
    if (!adapterEnabled || !cardFitEnabled) return;
    void requestCardFit();
  }, [adapterEnabled, cardFitEnabled, requestCardFit]);

  useEffect(() => {
    if (!adapterEnabled) return;
    if (!abandonmentEnabled && !qualityGuidanceEnabled) return;
    if (fallbackStage !== 'in_form') return;

    let cancelled = false;
    const run = async () => {
      if (cancelled) return;
      if (inFormRequestInFlightRef.current) return;
      if (Date.now() < nextInFormHintEligibleAtRef.current) return;

      const metrics = aggregateMetrics(fieldMetricsRef.current);
      const stepIndex = Math.max(1, Number(currentStep || 1));
      const totalSteps = 4;
      const progressRatio = totalSteps > 1
        ? Math.max(0, Math.min(1, (stepIndex - 1) / (totalSteps - 1)))
        : 0;
      const fieldsTouched = Object.keys(fieldMetricsRef.current || {}).length;
      const sessionAgeMs = Date.now() - sessionStartedAtRef.current;
      if (sessionAgeMs < minSessionAgeMs) return;
      if (fieldsTouched < minFieldsTouched) return;

      const activityScore =
        metrics.time_spent +
        metrics.keystrokes * 120 +
        metrics.backspaces * 600 +
        metrics.errors * 900 +
        metrics.focus_count * 250;
      if (activityScore < minActivityScore) return;

      const decisionContext = {
        market: marketId || undefined,
        marketId: marketId || undefined,
        step_index: stepIndex,
        total_steps: totalSteps,
        progress_ratio: progressRatio,
        fields_touched: fieldsTouched,
        session_age_ms: sessionAgeMs,
        ...runtimeExtraContext,
      };
      const requestSignature = stableSerialize({
        stage: fallbackStage,
        location: fallbackLocation,
        stepIndex,
        metrics,
        decisionContext,
      });
      const now = Date.now();
      if (
        requestSignature === lastInFormSignatureRef.current &&
        now - lastInFormRequestAtRef.current < idleRefreshMs
      ) {
        return;
      }
      lastInFormSignatureRef.current = requestSignature;
      lastInFormRequestAtRef.current = now;

      let decision: DecisionResponse | null = null;
      inFormRequestInFlightRef.current = true;
      try {
        if (abandonmentEnabled && qualityGuidanceEnabled) {
          if (shouldTrigger(abandonmentRequestConfig, { stage: fallbackStage, locationKey: fallbackLocation })) {
            decision = await getDecision(abandonmentRequestConfig.fieldId, metrics, {
              force: true,
              scope: abandonmentRequestConfig.scope,
              phase: abandonmentRequestConfig.phase,
              decision_type: 'auto',
              extraContext: decisionContext,
            });
          }
        } else if (abandonmentEnabled) {
          if (shouldTrigger(abandonmentRequestConfig, { stage: fallbackStage, locationKey: fallbackLocation })) {
            decision = await getDecision(abandonmentRequestConfig.fieldId, metrics, {
              force: true,
              scope: abandonmentRequestConfig.scope,
              phase: abandonmentRequestConfig.phase,
              decision_type: abandonmentRequestConfig.decision_type,
              extraContext: decisionContext,
            });
          }
        }

        if (
          (!decision || decision.action === 'NO_ACTION') &&
          !abandonmentEnabled &&
          qualityGuidanceEnabled &&
          shouldTrigger(qualityRequestConfig, { stage: fallbackStage, locationKey: fallbackLocation })
        ) {
          decision = await getDecision(qualityRequestConfig.fieldId, metrics, {
            force: true,
            scope: qualityRequestConfig.scope,
            phase: qualityRequestConfig.phase,
            decision_type: qualityRequestConfig.decision_type,
            extraContext: decisionContext,
          });
        }
      } finally {
        inFormRequestInFlightRef.current = false;
      }

      if (!decision) return;
      if (!ACTIONABLE_IN_FORM_ACTIONS.has(decision.action) && decision.action !== 'NO_ACTION') return;

      setState((prev) => {
        if (sameDecision(prev.inFormDecision, decision)) return prev;
        return { ...prev, inFormDecision: decision };
      });
      if (ACTIONABLE_IN_FORM_ACTIONS.has(decision.action)) {
        // Cooldown prevents stacked hints and keeps interventions non-disruptive.
        nextInFormHintEligibleAtRef.current = Date.now() + hintCooldownMs;
      }
    };

    void run();
    const timer = setInterval(() => { void run(); }, interactionWindowMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    adapterEnabled,
    fallbackStage,
    fallbackLocation,
    abandonmentEnabled,
    qualityGuidanceEnabled,
    interactionWindowMs,
    minSessionAgeMs,
    minFieldsTouched,
    minActivityScore,
    idleRefreshMs,
    hintCooldownMs,
    marketId,
    currentStep,
    getDecision,
    abandonmentRequestConfig,
    qualityRequestConfig,
    runtimeExtraContext,
    runtimeExtraContextSerialized,
  ]);

  const value = useMemo(() => ({
    enabled: adapterEnabled,
    cardFitEnabled,
    abandonmentEnabled,
    qualityGuidanceEnabled,
    stage: fallbackStage,
    locationKey: fallbackLocation,
    state,
    requestCardFit,
    dismissInFormDecision,
  }), [
    adapterEnabled,
    cardFitEnabled,
    abandonmentEnabled,
    qualityGuidanceEnabled,
    fallbackStage,
    fallbackLocation,
    state,
    requestCardFit,
    dismissInFormDecision,
  ]);

  return value;
}
