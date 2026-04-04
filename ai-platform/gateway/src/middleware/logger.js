'use strict';

const pino = require('pino');
const config = require('../config');

const PINO_LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'];

// Known PII field names — values are replaced with '[MASKED]' before logging
const PII_FIELDS = new Set(['email', 'name', 'phone', 'ssn', 'dob', 'address']);

/**
 * Recursively masks known PII field values in an object.
 * Returns a new object; does not mutate the original.
 *
 * @param {Record<string, unknown>} obj
 * @returns {Record<string, unknown>}
 */
function maskPii(obj) {
  if (obj === null || typeof obj !== 'object' || Array.isArray(obj)) {
    return obj;
  }

  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    if (PII_FIELDS.has(key.toLowerCase())) {
      result[key] = '[MASKED]';
    } else if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      result[key] = maskPii(value);
    } else {
      result[key] = value;
    }
  }
  return result;
}

function resolveLogLevel(configuredLevel, nodeEnv) {
  const level = configuredLevel.toLowerCase();
  if (nodeEnv === 'production') {
    const levelIndex = PINO_LEVELS.indexOf(level);
    const warnIndex = PINO_LEVELS.indexOf('warn');
    // Enforce minimum 'warn' in production
    return levelIndex >= warnIndex ? level : 'warn';
  }
  return level;
}

const logger = pino({
  level: resolveLogLevel(config.logLevel, config.nodeEnv),
});

module.exports = logger;
module.exports.maskPii = maskPii;
