'use strict';

// Feature: ai-decisioning-sidecar-platform
// Validates: Requirements 2.3

/**
 * Default rule definitions for the override engine.
 *
 * Rules are evaluated in order — first match wins.
 * These rules act as a safety net for the demo scenarios, ensuring the
 * correct action is shown even if the ML model's prediction is borderline.
 *
 * Scenario behavioral signatures (from useScenarioSimulator.ts):
 *   Normal User:    time_spent≥2000, keystrokes≥6, backspace_ratio<0.3  → continue
 *   Hesitant User:  time_spent≥6000, keystrokes≤5                       → show_help
 *   Error-Prone:    keystrokes≥8,    backspace_ratio≥0.4                 → intervene
 *   Near Drop-Off:  time_spent≥5000, keystrokes=0                       → show_help
 */
const defaultRules = [
  {
    // Near drop-off: user stalled — no keystrokes after 5s
    tenantId: '*',
    journey: '*',
    condition: (p) =>
      p.context &&
      p.context.time_spent >= 5000 &&
      p.context.keystrokes === 0,
    override: {
      action: 'show_help',
      message: "Looks like you're stuck. Here's a tip: enter your gross annual income before tax.",
    },
  },
  {
    // Error-prone: high backspace ratio (≥40% of keystrokes)
    tenantId: '*',
    journey: '*',
    condition: (p) =>
      p.context &&
      p.context.keystrokes >= 8 &&
      p.context.backspaces / p.context.keystrokes >= 0.4,
    override: {
      action: 'intervene',
      message: "We've simplified the form to make it easier to complete.",
    },
  },
  {
    // Hesitant: long dwell time with very few keystrokes
    tenantId: '*',
    journey: '*',
    condition: (p) =>
      p.context &&
      p.context.time_spent >= 6000 &&
      p.context.keystrokes <= 5,
    override: {
      action: 'show_help',
      message: 'Take your time. Enter your total annual salary including bonuses.',
    },
  },
  {
    // Low confidence fallback
    tenantId: '*',
    journey: '*',
    condition: (p) => p.confidence < 0.5,
    override: {
      action: 'show_help',
      message: 'We noticed you might need assistance.',
    },
  },
];

module.exports = defaultRules;
