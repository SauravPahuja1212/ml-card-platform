'use strict';

// Feature: ai-decisioning-sidecar-platform
// Validates: Requirements 2.3

const defaultRules = require('./defaultRules');

/**
 * Load rules from RULE_OVERRIDES env var (JSON string) or fall back to defaultRules.
 * RULE_OVERRIDES must be a JSON array of rule objects with a `condition` expressed
 * as a JS expression string (e.g. "prediction.confidence < 0.5").
 */
function loadRules() {
  const envRules = process.env.RULE_OVERRIDES;
  if (!envRules) {
    return defaultRules;
  }

  try {
    const parsed = JSON.parse(envRules);
    // Convert condition strings to functions
    return parsed.map((rule) => ({
      ...rule,
      condition:
        typeof rule.condition === 'string'
          ? // eslint-disable-next-line no-new-func
            new Function('prediction', `return (${rule.condition})`)
          : rule.condition,
    }));
  } catch {
    return defaultRules;
  }
}

const rules = loadRules();

/**
 * Evaluates configured rules in priority order (array index) against the prediction.
 * Returns the first-match override merged into the prediction.
 * Returns the unmodified prediction if no rule matches.
 *
 * @param {string} tenantId
 * @param {string} journey
 * @param {object} prediction - { action, message, confidence, model_version, ... }
 * @returns {object} Prediction, possibly with overridden fields
 */
function applyOverrides(tenantId, journey, prediction) {
  for (const rule of rules) {
    const tenantMatch = rule.tenantId === '*' || rule.tenantId === tenantId;
    const journeyMatch = rule.journey === '*' || rule.journey === journey;

    if (tenantMatch && journeyMatch && rule.condition(prediction)) {
      return { ...prediction, ...rule.override };
    }
  }

  return prediction;
}

module.exports = { applyOverrides };
