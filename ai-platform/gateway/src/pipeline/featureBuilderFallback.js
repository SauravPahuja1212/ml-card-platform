'use strict'

// Fallback builder for standalone gateway container images where
// ../../feature-builder is not present in the runtime filesystem.
// Keep this logic aligned with ai-platform/feature-builder.

const FEATURE_SPEC = {
  feature_version: 'fb_v1',
  base_features: [
    'time_spent',
    'keystrokes',
    'backspaces',
    'focus_count',
    'errors',
    'progress_ratio',
    'step_index',
    'field_type_code',
    'session_age_seconds',
  ],
  derived_features: [
    'hesitation_score',
    'typing_speed',
    'error_ratio',
    'progress_rate',
    'focus_intensity',
  ],
}

function toNumber(value, fallback = 0) {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

function inferFieldName(context = {}, scope = {}) {
  if (typeof context.active_field === 'string' && context.active_field) return context.active_field
  if (typeof context.field === 'string' && context.field) return context.field
  if (typeof scope.field === 'string' && scope.field) return scope.field
  return ''
}

function fieldTypeCode(fieldName) {
  const f = String(fieldName || '').toLowerCase()
  if (!f) return 0
  if (f.includes('email')) return 1
  if (f.includes('phone')) return 2
  if (f.includes('income') || f.includes('amount')) return 3
  if (f.includes('identity') || f.includes('ssn') || f.includes('ni') || f.includes('pan')) return 4
  return 0
}

function buildFeatureMap(context = {}, scope = {}) {
  const timeSpent = toNumber(context.time_spent)
  const keystrokes = toNumber(context.keystrokes)
  const backspaces = toNumber(context.backspaces)
  const focusCount = toNumber(context.focus_count)
  const errors = toNumber(context.errors)
  const progressRatio = Math.max(0, Math.min(1, toNumber(context.progress_ratio)))
  const stepIndex = Math.max(1, toNumber(context.step_index || 1, 1))
  const sessionAgeSeconds = Math.max(0, toNumber(context.session_age_ms) / 1000)
  const fieldName = inferFieldName(context, scope)
  const fieldType = fieldTypeCode(fieldName)

  const hesitationScore = timeSpent + backspaces * 2
  const typingSpeed = keystrokes / Math.max(timeSpent, 1)
  const errorRatio = backspaces / Math.max(keystrokes, 1)
  const progressRate = progressRatio / Math.max(sessionAgeSeconds, 1)
  const focusIntensity = focusCount / Math.max(keystrokes, 1)

  return {
    time_spent: timeSpent,
    keystrokes,
    backspaces,
    focus_count: focusCount,
    errors,
    progress_ratio: progressRatio,
    step_index: stepIndex,
    field_type_code: fieldType,
    session_age_seconds: sessionAgeSeconds,
    hesitation_score: hesitationScore,
    typing_speed: typingSpeed,
    error_ratio: errorRatio,
    progress_rate: progressRate,
    focus_intensity: focusIntensity,
  }
}

function buildFeatureVector(context = {}, scope = {}) {
  const featureMap = buildFeatureMap(context, scope)
  const featureNames = [...FEATURE_SPEC.base_features, ...FEATURE_SPEC.derived_features]
  const features = featureNames.map((name) => toNumber(featureMap[name]))
  return {
    featureVersion: FEATURE_SPEC.feature_version,
    featureNames,
    features,
    featureMap,
  }
}

module.exports = {
  buildFeatureVector,
}

