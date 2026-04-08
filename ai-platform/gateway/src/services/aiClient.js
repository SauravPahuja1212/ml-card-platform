'use strict';

// Validates: Requirements 2.2, 2.6, 8.8

const config = require('../config');
const logger = require('../middleware/logger');

const TIMEOUT_MS = Math.max(500, Number(config.aiServiceTimeoutMs || 3000));

/**
 * POSTs a prediction request to the AI_Service /predict endpoint.
 * Uses a 5s AbortController timeout.
 * On timeout or connection error, returns a structured error object (does NOT throw).
 *
 * @param {string} requestId - Unique request identifier for tracing
 * @param {object} payload   - { tenantId, journey, context }
 * @returns {object} Parsed JSON response from AI_Service, or { error: true, message: string }
 */
async function predict(requestId, payload) {
  const startMs = Date.now();
  const url = `${config.aiServiceUrl}/predict`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    // node-fetch v3 is ESM-only; use dynamic import for CJS compatibility
    const { default: fetch } = await import('node-fetch');

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const latencyMs = Date.now() - startMs;
    const data = await response.json().catch(() => ({}));

    logger.info({ requestId, latencyMs, statusCode: response.status }, 'aiClient.predict response');

    if (!response.ok) {
      return {
        error: true,
        statusCode: response.status,
        message: data?.detail || `AI service returned HTTP ${response.status}`,
      };
    }

    return data;
  } catch (err) {
    const latencyMs = Date.now() - startMs;
    const isTimeout = err.name === 'AbortError';
    const message = isTimeout
      ? `AI service request timed out after ${TIMEOUT_MS}ms`
      : `AI service connection error: ${err.message}`;

    logger.error({ requestId, latencyMs, err: err.message }, 'aiClient.predict failed');

    return { error: true, message };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { predict };
