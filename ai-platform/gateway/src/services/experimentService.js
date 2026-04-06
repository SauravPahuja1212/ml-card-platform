'use strict'

// Feature: ai-decisioning-platform-v2
// Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6

/**
 * FNV-1a 32-bit hash — deterministic, fast, uniform distribution.
 * @param {string} str
 * @returns {number} unsigned 32-bit integer
 */
function fnv1a32(str) {
  let hash = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i)
    hash = (hash * 0x01000193) >>> 0
  }
  return hash
}

/**
 * Validates an Experiment_Config object.
 * @param {object} config
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateExperimentConfig(config) {
  const errors = []
  if (!config.experiments || !Array.isArray(config.experiments)) {
    errors.push('experiments must be an array')
    return { valid: false, errors }
  }
  for (const exp of config.experiments) {
    const sum = (exp.distribution || []).reduce((a, b) => a + b, 0)
    if (sum !== 100) {
      errors.push(`experiment ${exp.experiment}: distribution must sum to 100, got ${sum}`)
    }
  }
  return { valid: errors.length === 0, errors }
}

/**
 * Deterministically assigns a variant for a given sessionId + experimentId.
 *
 * @param {object[]} experiments  - Loaded experiment config array
 * @param {string}   experimentId
 * @param {string}   sessionId
 * @returns {{ variant: string|null, experimentId: string }}
 */
function assignVariant(experiments, experimentId, sessionId) {
  const exp = experiments.find(e => e.experiment === experimentId)
  if (!exp) {
    console.warn(JSON.stringify({ level: 'warn', event: 'experiment_not_found', experimentId }))
    return { variant: null, experimentId }
  }

  const hash = fnv1a32(sessionId || '')
  const bucket = hash % 100
  let cumulative = 0
  for (let i = 0; i < exp.variants.length; i++) {
    cumulative += exp.distribution[i]
    if (bucket < cumulative) return { variant: exp.variants[i], experimentId }
  }
  return { variant: exp.variants[0], experimentId }
}

module.exports = { validateExperimentConfig, assignVariant, fnv1a32 }
