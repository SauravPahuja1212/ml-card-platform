/** Configuration for the SidecarClient. Requirements: 7.3 */
export interface SidecarConfig {
  baseUrl: string;
  tenantId: string;
}

/** Behavioral metrics captured from user interaction. */
export interface BehavioralMetrics {
  time_spent: number;
  keystrokes: number;
  backspaces: number;
  focus_count: number;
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

/** Payload sent to POST /decision (tenantId is injected by the client). Requirements: 7.2 */
export interface DecisionRequest {
  journey: string;
  context: BehavioralMetrics;
}

/** Response from POST /decision. */
export interface DecisionResponse {
  action: string;
  message: string;
  confidence: number;
  model_version: string;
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
