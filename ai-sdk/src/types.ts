/** Configuration for the SidecarClient. Requirements: 7.3 */
export interface SidecarConfig {
  baseUrl: string;
  tenantId: string;
  /** API key for gateway authentication (X-API-Key header). Defaults to empty string. */
  apiKey?: string;
}

/** Behavioral metrics captured from user interaction. */
export interface BehavioralMetrics {
  time_spent: number;
  keystrokes: number;
  backspaces: number;
  focus_count: number;
  /** Count of validation errors on this field (e.g. invalid email attempts). */
  errors?: number;
  /** Optional session-level context for stage-aware interventions. */
  step_index?: number;
  progress_ratio?: number;
  session_age_ms?: number;
  fields_touched?: number;
  consecutive_valid_inputs?: number;
  interventions_shown?: number;
  ms_since_last_intervention?: number;
  active_field?: string;
  field?: string;
}

/** Payload sent to POST /events (tenantId is injected by the client). Requirements: 7.1 */
export interface EventPayload {
  journey: string;
  sessionId: string;
  eventType: string;
  payload: Record<string, unknown>;
}

/** Response from POST /events. */
export interface EventResponse {
  eventId: string;
  requestId: string;
}

/** Scope of a decision — constrains where the decision applies. */
export interface DecisionScope {
  type: 'FIELD' | 'SECTION' | 'PAGE' | 'GLOBAL';
  field?: string;
  section?: string;
  page?: string;
}

export type DecisionAction =
  | 'SHOW_TOOLTIP'
  | 'MARK_OPTIONAL'
  | 'COLLAPSE_SECTION'
  | 'SHOW_NUDGE'
  | 'SHOW_CARD_FIT'
  | 'SHOW_SAVE_RESUME'
  | 'SHOW_QUALITY_HINT'
  | 'NO_ACTION'
  | 'SHOW_HELP'
  | 'SIMPLIFY_FORM'
  | 'show_help'
  | 'intervene'
  | 'show_nudge'
  | 'continue'
  | string;

export interface DecisionMetadata {
  tooltipKey?: string;
  latencyMs?: number;
  confidenceBand?: 'LOW' | 'MEDIUM' | 'HIGH' | string;
  cards?: Array<{
    cardId: string;
    name: string;
    score: number;
    reasons: string[];
  }>;
  riskScore?: number;
  qualityScore?: number;
  topFactors?: Array<{ feature: string; impact: string }>;
  featureVersion?: string;
  rawFeatures?: Record<string, number>;
  derivedFeatures?: Record<string, number>;
  validation?: {
    valid: boolean;
    errors: string[];
    warnings: string[];
  };
  suppressedBy?: string | null;
  shadow?: Record<string, unknown> | null;
  [key: string]: unknown;
}

export type DecisionPhase = 'pre_form' | 'in_form';
export type DecisionType = 'card_fit' | 'abandonment' | 'quality_guidance' | 'auto';

/** Payload sent to POST /decision (tenantId is injected by the client). Requirements: 7.2 */
export interface DecisionRequest {
  journey: string;
  context: BehavioralMetrics;
  sessionId?: string;
  phase?: DecisionPhase;
  decision_type?: DecisionType;
  /** Optional scope — tells the engine which field/section/page triggered this request. */
  scope?: DecisionScope;
}

/** Response from POST /decision. */
export interface DecisionResponse {
  action: DecisionAction;
  message: string;
  confidence: number;
  model_version: string;
  rule_id: string | null;
  experiment_variant: string | null;
  /** Scope of the decision — frontend must only render if scope matches active context. */
  scope: DecisionScope | null;
  metadata?: DecisionMetadata;
  latency_ms?: number | null;
  /** Drop-off risk score from the binary risk model (0.0–1.0). */
  drop_off_risk: number | null;
  /** Human-readable confidence level: "LOW" | "MEDIUM" | "HIGH" */
  drop_off_confidence: string | null;
}

/**
 * Error thrown when the Gateway returns a non-2xx response. Requirements: 7.4
 * Contains the HTTP status code and the parsed response body.
 */
export class SidecarError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, body: unknown) {
    super(`SidecarError: HTTP ${status}`);
    this.name = 'SidecarError';
    this.status = status;
    this.body = body;
    // Restore prototype chain for instanceof checks in transpiled code
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
