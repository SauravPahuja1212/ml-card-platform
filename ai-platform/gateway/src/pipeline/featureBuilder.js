'use strict'

// Feature: ai-decisioning-platform-v2
// Validates: Requirements 4.3, 12.3

let buildFeatureVector
try {
  // Monorepo layout: ai-platform/gateway/src/pipeline -> ai-platform/feature-builder
  ({ buildFeatureVector } = require('../../../feature-builder'))
} catch (_err) {
  // Container layout fallback when gateway is built standalone.
  ({ buildFeatureVector } = require('./featureBuilderFallback'))
}

/**
 * Normalizes raw request context into the feature vector expected by the ML model.
 * Optionally merges fraudSignals if present (Requirement 12.3) and returns
 * a deterministic feature map with versioning.
 *
 * @param {object} context
 * @param {object} [fraudSignals] - Optional fraud signal features
 * @param {object} [scope]        - Optional decision scope to infer field type features
 * @returns {{ features: number[], featureNames: string[], featureVersion: string, featureMap: object }}
 */
function buildFeatures(context, fraudSignals, scope) {
  const built = buildFeatureVector(context || {}, scope || {})
  const featureNames = [...built.featureNames]
  const features = [...built.features]
  const featureMap = { ...built.featureMap }
  const rawFeatures = { ...(built.rawFeatures || {}) }
  const derivedFeatures = { ...(built.derivedFeatures || {}) }
  const validation = {
    valid: built.validation?.valid !== false,
    errors: Array.isArray(built.validation?.errors) ? [...built.validation.errors] : [],
    warnings: Array.isArray(built.validation?.warnings) ? [...built.validation.warnings] : [],
  }

  if (fraudSignals) {
    Object.entries(fraudSignals).forEach(([k, v]) => {
      featureNames.push(k)
      features.push(Number(v) || 0)
      featureMap[k] = Number(v) || 0
      derivedFeatures[k] = Number(v) || 0
    })
  }

  return {
    features,
    featureNames,
    featureVersion: built.featureVersion,
    featureMap,
    rawFeatures,
    derivedFeatures,
    validation,
  }
}

module.exports = { buildFeatures }
