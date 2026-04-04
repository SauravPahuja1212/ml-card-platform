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
    payload: { type: 'object' },
  },
  required: ['tenantId', 'journey', 'sessionId', 'eventType', 'payload'],
  additionalProperties: true,
};

const validate = ajv.compile(schema);

module.exports = validate;
