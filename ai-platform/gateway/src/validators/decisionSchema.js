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
    phase: { type: 'string', enum: ['pre_form', 'in_form'] },
    decision_type: { type: 'string', enum: ['card_fit', 'abandonment', 'quality_guidance', 'auto'] },
    context: {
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
        interventions_shown: { type: 'number' },
        ms_since_last_intervention: { type: 'number' },
      },
      required: ['time_spent', 'keystrokes', 'backspaces', 'focus_count'],
      additionalProperties: true,
    },
    scope: {
      type: 'object',
      properties: {
        type:    { type: 'string', enum: ['FIELD', 'SECTION', 'PAGE', 'GLOBAL'] },
        field:   { type: 'string' },
        section: { type: 'string' },
        page:    { type: 'string' },
      },
      required: ['type'],
      additionalProperties: false,
      allOf: [
        {
          if: { properties: { type: { const: 'FIELD' } } },
          then: { required: ['field'] },
        },
        {
          if: { properties: { type: { const: 'SECTION' } } },
          then: { required: ['section'] },
        },
        {
          if: { properties: { type: { const: 'PAGE' } } },
          then: { required: ['page'] },
        },
      ],
    },
  },
  required: ['tenantId', 'journey', 'context', 'scope'],
  additionalProperties: true,
};

const validate = ajv.compile(schema);

module.exports = validate;
