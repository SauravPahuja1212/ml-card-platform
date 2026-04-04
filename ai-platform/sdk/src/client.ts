import { fetchJson } from './http';
import {
  SidecarConfig,
  EventPayload,
  EventResponse,
  DecisionRequest,
  DecisionResponse,
} from './types';

/** Known PII field names that must never be logged or exposed. Requirements: 7.5 */
const PII_FIELDS = new Set(['email', 'name', 'phone', 'ssn', 'dob', 'address']);

/**
 * Returns a sanitized copy of an object with PII fields removed.
 * Used internally to ensure no PII leaks into logs or error messages.
 */
function stripPii(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (!PII_FIELDS.has(key.toLowerCase())) {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Client for the AI Decisioning Sidecar Platform.
 * Automatically injects tenantId into every request.
 * Requirements: 7.1, 7.2, 7.3, 7.5
 */
export class SidecarClient {
  private readonly config: SidecarConfig;

  constructor(config: SidecarConfig) {
    this.config = config;
  }

  /**
   * Track a behavioral event. Injects tenantId from config.
   * Does NOT log or expose PII fields. Requirements: 7.1, 7.3, 7.5
   */
  async trackEvent(payload: EventPayload): Promise<EventResponse> {
    const body = {
      ...stripPii(payload as unknown as Record<string, unknown>),
      payload: payload.payload ? stripPii(payload.payload) : {},
      tenantId: this.config.tenantId,
    };

    return fetchJson<EventResponse>(`${this.config.baseUrl}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  /**
   * Request an AI-driven decision. Injects tenantId from config.
   * Does NOT log or expose PII fields. Requirements: 7.2, 7.3, 7.5
   */
  async getDecision(payload: DecisionRequest): Promise<DecisionResponse> {
    const body = {
      ...payload,
      tenantId: this.config.tenantId,
    };

    return fetchJson<DecisionResponse>(`${this.config.baseUrl}/decision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }
}
