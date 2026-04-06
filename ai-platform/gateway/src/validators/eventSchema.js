'use strict';

// Feature: ai-decisioning-sidecar-platform
// Validates: Requirements 3.1, 4.1

const Ajv = require('ajv');

const ajv = new Ajv({ allErrors: true });

const schema = {
  type: 'object',
  properties: {
    tenantId: { type: 'string' },
    journey: { type: 'string' },
    sessionId: { type: 'string' },
    eventType: { type: 'string' },
    payload: {
      type: 'object',
      properties: {
        field: { type: 'string' },
        fieldId: { type: 'string' },
        timestamp: { anyOf: [{ type: 'string' }, { type: 'number' }] },
        action_shown: { anyOf: [{ type: 'string' }, { type: 'null' }] },
        action_dismissed: { type: 'boolean' },
        action_accepted: { type: 'boolean' },
        completed: { type: 'boolean' },
        time_to_complete: { type: 'number' },
        features: {
          type: 'object',
          properties: {
            time_spent: { type: 'number' },
            keystrokes: { type: 'number' },
            backspaces: { type: 'number' },
            focus_count: { type: 'number' },
            errors: { type: 'number' },
            step_index: { type: 'number' },
            progress_ratio: { type: 'number' },
            session_age_ms: { type: 'number' },
            fields_touched: { type: 'number' },
            consecutive_valid_inputs: { type: 'number' },
            phase: { type: 'string' },
          },
          required: [],
          additionalProperties: true,
        },
      },
      required: [],
      additionalProperties: true,
    },
  },
  required: ['tenantId', 'journey', 'sessionId', 'eventType', 'payload'],
  additionalProperties: true,
};

const validate = ajv.compile(schema);

module.exports = validate;
