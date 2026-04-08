import {
  useRef,
  useCallback,
  useState,
  useEffect,
  useContext,
  createContext,
} from 'react';
import type { ReactNode } from 'react';
import { createElement } from 'react';
import { SidecarClient } from './client';
import type {
  BehavioralMetrics,
  DecisionPhase,
  DecisionResponse,
  DecisionScope,
  DecisionType,
  SidecarConfig,
} from './types';

const DEFAULT_FIELD_SECTION_MAP: Record<string, string> = {
  firstName: 'personal',
  lastName: 'personal',
  email: 'personal',
  phone: 'personal',
  dateOfBirth: 'personal',
  postcode: 'personal',
  employerName: 'employment',
  annualIncome: 'employment',
  employmentType: 'employment',
  yearsAtEmployer: 'employment',
  rewardPreference: 'employment',
  identityNumber: 'identity',
  addressLine1: 'identity',
  city: 'identity',
  residencyStatus: 'identity',
};

const DEFAULT_SCOPE_FIELD_ALIASES: Record<string, string[]> = {
  annualIncome: ['income', 'annual_income'],
  employerName: ['employer', 'employer_name'],
  identityNumber: ['identity', 'identity_number', 'ssn', 'niNumber', 'pan'],
  rewardPreference: ['reward_preference', 'preferred_rewards', 'intent'],
};

const DEFAULT_DEBOUNCE_MS = 300;
const DEFAULT_CACHE_TTL_MS = 5000;
const DEFAULT_INACTIVITY_MS = 5000;

interface FieldCacheEntry {
  decision: DecisionResponse;
  timestamp: number;
}

export function isScopeSafe(
  scope: DecisionScope | null | undefined,
  fieldId: string,
  section?: string,
  scopeFieldAliases: Record<string, string[]> = DEFAULT_SCOPE_FIELD_ALIASES
): boolean {
  if (!scope) return false;
  if (scope.type === 'GLOBAL') return true;
  if (scope.type === 'PAGE') return true;
  if (scope.type === 'SECTION') return !scope.section || scope.section === section;
  if (scope.type === 'FIELD') {
    if (!fieldsEquivalent(scope.field ?? '', fieldId, scopeFieldAliases)) return false;
    if (scope.section && scope.section !== section) return false;
    return true;
  }
  return false;
}

function resolveEquivalentFields(
  fieldId: string,
  scopeFieldAliases: Record<string, string[]>
): Set<string> {
  const out = new Set<string>([fieldId]);
  const direct = scopeFieldAliases[fieldId] || [];
  for (const alias of direct) out.add(alias);

  for (const [canonical, aliases] of Object.entries(scopeFieldAliases)) {
    if (canonical === fieldId) continue;
    if (Array.isArray(aliases) && aliases.includes(fieldId)) {
      out.add(canonical);
      for (const alias of aliases) out.add(alias);
    }
  }
  return out;
}

function fieldsEquivalent(
  left: string,
  right: string,
  scopeFieldAliases: Record<string, string[]>
): boolean {
  if (!left || !right) return false;
  if (left === right) return true;
  const leftSet = resolveEquivalentFields(left, scopeFieldAliases);
  if (leftSet.has(right)) return true;
  const rightSet = resolveEquivalentFields(right, scopeFieldAliases);
  return rightSet.has(left);
}

function createSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sdk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface AISessionConfig extends SidecarConfig {
  journey: string;
  fieldSectionMap?: Record<string, string>;
  scopeFieldAliases?: Record<string, string[]>;
  enabled?: boolean;
  debounceMs?: number;
  cacheTtlMs?: number;
}

interface AISessionContextValue {
  client: SidecarClient | null;
  sessionId: string;
  tenantId: string;
  journey: string;
  enabled: boolean;
  fieldSectionMap: Record<string, string>;
  scopeFieldAliases: Record<string, string[]>;
  debounceMs: number;
  cacheTtlMs: number;
  activeFieldRef: React.MutableRefObject<string | null>;
  cacheRef: React.MutableRefObject<Map<string, FieldCacheEntry>>;
  requestSeqRef: React.MutableRefObject<Map<string, number>>;
}

const AISessionContext = createContext<AISessionContextValue>({
  client: null,
  sessionId: '',
  tenantId: '',
  journey: '',
  enabled: true,
  fieldSectionMap: DEFAULT_FIELD_SECTION_MAP,
  scopeFieldAliases: DEFAULT_SCOPE_FIELD_ALIASES,
  debounceMs: DEFAULT_DEBOUNCE_MS,
  cacheTtlMs: DEFAULT_CACHE_TTL_MS,
  activeFieldRef: { current: null },
  cacheRef: { current: new Map<string, FieldCacheEntry>() },
  requestSeqRef: { current: new Map<string, number>() },
});

export function AIProvider({
  config,
  sessionId,
  children,
}: {
  config: AISessionConfig;
  sessionId?: string;
  children: ReactNode;
}): JSX.Element {
  const clientRef = useRef<SidecarClient | null>(null);
  const clientConfigRef = useRef<{ baseUrl: string; tenantId: string; apiKey: string }>({
    baseUrl: config.baseUrl,
    tenantId: config.tenantId,
    apiKey: config.apiKey ?? '',
  });
  const activeFieldRef = useRef<string | null>(null);
  const cacheRef = useRef<Map<string, FieldCacheEntry>>(new Map());
  const requestSeqRef = useRef<Map<string, number>>(new Map());
  const sessionIdRef = useRef<string>(sessionId || createSessionId());

  // Keep generated session ID stable across rerenders unless an explicit sessionId is provided.
  if (sessionId && sessionIdRef.current !== sessionId) {
    sessionIdRef.current = sessionId;
  }

  const nextClientConfig = {
    baseUrl: config.baseUrl,
    tenantId: config.tenantId,
    apiKey: config.apiKey ?? '',
  };

  if (
    config.enabled !== false &&
    (
      !clientRef.current ||
      clientConfigRef.current.baseUrl !== nextClientConfig.baseUrl ||
      clientConfigRef.current.tenantId !== nextClientConfig.tenantId ||
      clientConfigRef.current.apiKey !== nextClientConfig.apiKey
    )
  ) {
    clientRef.current = new SidecarClient({
      baseUrl: nextClientConfig.baseUrl,
      tenantId: nextClientConfig.tenantId,
      apiKey: nextClientConfig.apiKey,
    });
    clientConfigRef.current = nextClientConfig;
  }

  if (config.enabled === false) {
    clientRef.current = null;
  }

  const value: AISessionContextValue = {
    client: config.enabled !== false ? clientRef.current : null,
    sessionId: sessionIdRef.current,
    tenantId: config.tenantId,
    journey: config.journey,
    enabled: config.enabled !== false,
    fieldSectionMap: config.fieldSectionMap ?? DEFAULT_FIELD_SECTION_MAP,
    scopeFieldAliases: config.scopeFieldAliases ?? DEFAULT_SCOPE_FIELD_ALIASES,
    debounceMs: config.debounceMs ?? DEFAULT_DEBOUNCE_MS,
    cacheTtlMs: config.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS,
    activeFieldRef,
    cacheRef,
    requestSeqRef,
  };

  return createElement(AISessionContext.Provider, { value }, children);
}

export function useAISession() {
  const ctx = useContext(AISessionContext);
  return {
    sessionId: ctx.sessionId,
    tenantId: ctx.tenantId,
    journey: ctx.journey,
    enabled: ctx.enabled,
  };
}

function getCachedDecision(
  cacheRef: React.MutableRefObject<Map<string, FieldCacheEntry>>,
  fieldId: string,
  ttlMs: number
): DecisionResponse | null {
  const entry = cacheRef.current.get(fieldId);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > ttlMs) {
    cacheRef.current.delete(fieldId);
    return null;
  }
  return entry.decision;
}

export function useAIDecision() {
  const {
    client,
    sessionId,
    journey,
    fieldSectionMap,
    scopeFieldAliases,
    enabled,
    cacheRef,
    cacheTtlMs,
    requestSeqRef,
    activeFieldRef,
  } = useContext(AISessionContext);

  const getDecision = useCallback(
    async (
      fieldId: string,
      metrics: BehavioralMetrics,
      options?: {
        force?: boolean;
        scope?: DecisionScope;
        phase?: DecisionPhase;
        decision_type?: DecisionType;
        extraContext?: Record<string, unknown>;
      }
    ): Promise<DecisionResponse | null> => {
      if (!enabled || !client) return null;

      if (!options?.force) {
        const cached = getCachedDecision(cacheRef, fieldId, cacheTtlMs);
        if (cached) return cached;
      }

      const nextSeq = (requestSeqRef.current.get(fieldId) || 0) + 1;
      requestSeqRef.current.set(fieldId, nextSeq);

      const section = fieldSectionMap[fieldId];
      const scope: DecisionScope =
        options?.scope ?? {
          type: 'FIELD',
          field: fieldId,
          ...(section ? { section } : {}),
        };

      try {
        const contextPayload = {
          ...metrics,
          ...(options?.extraContext || {}),
        } as unknown as BehavioralMetrics;

        const decision = await client.getDecision({
          journey,
          context: contextPayload,
          sessionId,
          scope,
          phase: options?.phase,
          decision_type: options?.decision_type,
        });

        const latestSeq = requestSeqRef.current.get(fieldId);
        // Drop stale responses from slower in-flight requests.
        if (latestSeq !== nextSeq) return null;

        if (decision.scope?.type === 'FIELD' && decision.scope.field) {
          if (!fieldsEquivalent(decision.scope.field, fieldId, scopeFieldAliases)) return null;
          if (
            activeFieldRef.current &&
            !fieldsEquivalent(decision.scope.field, activeFieldRef.current, scopeFieldAliases)
          ) {
            return null;
          }
        }

        if (!isScopeSafe(decision.scope, fieldId, section, scopeFieldAliases)) return null;

        cacheRef.current.set(fieldId, { decision, timestamp: Date.now() });
        return decision;
      } catch (err: unknown) {
        if ((err as Error)?.name === 'AbortError') return null;
        return null;
      }
    },
    [
      enabled,
      client,
      sessionId,
      journey,
      fieldSectionMap,
      scopeFieldAliases,
      cacheRef,
      cacheTtlMs,
      requestSeqRef,
      activeFieldRef,
    ]
  );

  return { getDecision };
}

export interface AIFieldState {
  decision: DecisionResponse | null;
  loading: boolean;
}

export interface AIFieldHandlers {
  trackEvent: (eventType: string, extra?: Record<string, unknown>) => void;
  onFocus: () => void;
  onBlur: () => void;
  onChange: (value: string) => void;
  onKeyDown: (e: { key: string }) => void;
  requestDecision: (options?: { immediate?: boolean; force?: boolean }) => void;
  clearDecision: () => void;
}

export function useAIField(
  fieldId: string,
  options?: {
    inactivityMs?: number;
    debounceMs?: number;
    onDecision?: (d: DecisionResponse) => void;
    onClear?: () => void;
  }
): AIFieldState & {
  trackEvent: (eventType: string, extra?: Record<string, unknown>) => void;
  requestDecision: (options?: { immediate?: boolean; force?: boolean }) => void;
  clearDecision: () => void;
  handlers: AIFieldHandlers;
} {
  const {
    client,
    sessionId,
    journey,
    enabled,
    activeFieldRef,
    debounceMs: providerDebounceMs,
  } = useContext(AISessionContext);
  const { getDecision } = useAIDecision();

  const [state, setState] = useState<AIFieldState>({ decision: null, loading: false });

  const metricsRef = useRef<BehavioralMetrics>({
    time_spent: 0,
    keystrokes: 0,
    backspaces: 0,
    focus_count: 0,
    errors: 0,
  });
  const focusStartRef = useRef<number | null>(null);
  const inactivityRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const inactivityMs = options?.inactivityMs ?? DEFAULT_INACTIVITY_MS;
  const debounceMs = options?.debounceMs ?? providerDebounceMs;

  const clearInactivity = useCallback(() => {
    if (inactivityRef.current) {
      clearTimeout(inactivityRef.current);
      inactivityRef.current = null;
    }
  }, []);

  const clearDebounce = useCallback(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    clearInactivity();
    clearDebounce();
  }, [clearInactivity, clearDebounce]);

  const clearDecision = useCallback(() => {
    setState((prev) => ({ ...prev, decision: null }));
    options?.onClear?.();
  }, [options]);

  const fireDecision = useCallback(
    async (force = false) => {
      if (!enabled) return;
      setState((s) => ({ ...s, loading: true }));
      const d = await getDecision(fieldId, { ...metricsRef.current }, { force });
      setState({ decision: d, loading: false });
      if (d) options?.onDecision?.(d);
    },
    [enabled, getDecision, fieldId, options]
  );

  const trackEvent = useCallback(
    (eventType: string, extra?: Record<string, unknown>) => {
      if (!client || !enabled) return;
      const timeToComplete =
        typeof extra?.time_to_complete === 'number'
          ? extra.time_to_complete
          : (typeof extra?.timeToComplete === 'number' ? extra.timeToComplete : undefined);
      const canonicalPayload: Record<string, unknown> = {
        field: fieldId,
        timestamp: new Date().toISOString(),
        features: {
          ...metricsRef.current,
        },
        action_shown: typeof extra?.action_shown === 'string' ? extra.action_shown : null,
        action_dismissed: Boolean(extra?.action_dismissed ?? false),
        action_accepted: Boolean(extra?.action_accepted ?? false),
        completed: Boolean(extra?.completed ?? false),
        ...(typeof timeToComplete === 'number' ? { time_to_complete: Math.max(0, timeToComplete) } : {}),
      };
      void client.trackEvent({
        journey,
        sessionId,
        eventType,
        payload: { ...canonicalPayload, ...(extra || {}) },
      }).catch(() => undefined);
    },
    [client, enabled, journey, sessionId, fieldId]
  );

  const requestDecision = useCallback(
    (requestOptions?: { immediate?: boolean; force?: boolean }) => {
      clearDebounce();
      if (requestOptions?.immediate) {
        void fireDecision(!!requestOptions.force);
        return;
      }
      debounceRef.current = setTimeout(() => {
        debounceRef.current = null;
        void fireDecision(!!requestOptions?.force);
      }, debounceMs);
    },
    [clearDebounce, debounceMs, fireDecision]
  );

  const resetInactivity = useCallback(() => {
    clearInactivity();
    inactivityRef.current = setTimeout(() => {
      inactivityRef.current = null;
      requestDecision({ immediate: true });
    }, inactivityMs);
  }, [clearInactivity, inactivityMs, requestDecision]);

  const onFocus = useCallback(() => {
    activeFieldRef.current = fieldId;
    focusStartRef.current = Date.now();
    metricsRef.current = { ...metricsRef.current, focus_count: metricsRef.current.focus_count + 1 };
    trackEvent('field_focus');
    resetInactivity();
  }, [activeFieldRef, fieldId, trackEvent, resetInactivity]);

  const onBlur = useCallback(() => {
    if (focusStartRef.current !== null) {
      metricsRef.current = {
        ...metricsRef.current,
        time_spent: metricsRef.current.time_spent + (Date.now() - focusStartRef.current),
      };
      focusStartRef.current = null;
    }
    if (activeFieldRef.current === fieldId) {
      activeFieldRef.current = null;
    }
    clearInactivity();
    trackEvent('field_blur');
    requestDecision({ immediate: true });
  }, [activeFieldRef, fieldId, clearInactivity, trackEvent, requestDecision]);

  const onChange = useCallback(
    (_value: string) => {
      metricsRef.current = { ...metricsRef.current, keystrokes: metricsRef.current.keystrokes + 1 };
      trackEvent('field_change');
      clearDecision();
      resetInactivity();
    },
    [trackEvent, clearDecision, resetInactivity]
  );

  const onKeyDown = useCallback((e: { key: string }) => {
    if (e.key === 'Backspace') {
      metricsRef.current = { ...metricsRef.current, backspaces: metricsRef.current.backspaces + 1 };
    }
  }, []);

  const handlers: AIFieldHandlers = {
    trackEvent,
    onFocus,
    onBlur,
    onChange,
    onKeyDown,
    requestDecision,
    clearDecision,
  };

  return {
    ...state,
    trackEvent,
    requestDecision,
    clearDecision,
    handlers,
  };
}
