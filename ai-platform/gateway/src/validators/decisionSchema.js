'use strict';

// Feature: ai-decisioning-sidecar-platform
// Validates: Requirements 3.2, 4.2

const Ajv = require('ajv');

const ajv = new Ajv({ allErrors: true });

const schema = {
  type: 'object',
  properties: {
    tenantId: { type: 'string' },
    journey: { type: 'string' },
    context: {
      type: 'object',
      properties: {
        time_spent: { type: 'number' },
        keystrokes: { type: 'number' },
        backspaces: { type: 'number' },
        focus_count: { type: 'number' },
      },
      required: ['time_spent', 'keystrokes', 'backspaces', 'focus_count'],
      additionalProperties: true,
    },
  },
  required: ['tenantId', 'journey', 'context'],
  additionalProperties: true,
};

const validate = ajv.compile(schema);

module.exports = validate;
