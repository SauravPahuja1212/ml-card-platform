'use strict';

// Feature: ai-decisioning-sidecar-platform
// Validates: Requirements 2.3

/**
 * Default rule definitions for the override engine.
 * Each rule: { tenantId, journey, condition(prediction), override: { action?, message? } }
 * Use '*' as a wildcard for tenantId or journey to match any value.
 */
const defaultRules = [
  {
    // Rule 1: If confidence < 0.5 for any tenant/journey, show help prompt
    tenantId: '*',
    journey: '*',
    condition: (prediction) => prediction.confidence < 0.5,
    override: {
      action: 'show_help',
      message: 'We noticed you might need assistance.',
    },
  },
];

module.exports = defaultRules;
