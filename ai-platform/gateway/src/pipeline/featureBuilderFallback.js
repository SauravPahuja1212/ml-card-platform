'use strict'

// Fallback builder for standalone gateway container images where
// ../../feature-builder is not present in the runtime filesystem.
// Keep this logic aligned with ai-platform/feature-builder.

const FEATURE_SPEC = {
  feature_version: 'fb_v2',
  base_features: [
    'time_spent',
    'keystrokes',
    'backspaces',
    'focus_count',
    'errors',
    'progress_ratio',
    'step_index',
    'phase_code',
    'field_type_code',
    'session_age_seconds',
  ],
  derived_features: [
    'hesitation_score',
    'typing_speed',
    'error_ratio',
    'progress_rate',
    'focus_intensity',
    'focus_switch_rate',
    'stability_score',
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

function phaseCode(context = {}) {
  const phase = String(context.phase || '').toLowerCase()
  return phase === 'pre_form' ? 0 : 1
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
  const phaseCodeValue = phaseCode(context)
  const sessionAgeSeconds = Math.max(0, toNumber(context.session_age_ms) / 1000)
  const consecutiveValidInputs = Math.max(0, toNumber(context.consecutive_valid_inputs))
  const fieldName = inferFieldName(context, scope)
  const fieldType = fieldTypeCode(fieldName)

  const hesitationScore = timeSpent + backspaces * 2
  const typingSpeed = keystrokes / Math.max(timeSpent, 1)
  const errorRatio = backspaces / Math.max(keystrokes, 1)
  const progressRate = progressRatio / Math.max(sessionAgeSeconds, 1)
  const focusIntensity = focusCount / Math.max(keystrokes, 1)
  const focusSwitchRate = focusCount / Math.max(timeSpent, 1)
  const stabilityScore = consecutiveValidInputs / Math.max(keystrokes, 1)

  return {
    time_spent: timeSpent,
    keystrokes,
    backspaces,
    focus_count: focusCount,
    errors,
    progress_ratio: progressRatio,
    step_index: stepIndex,
    phase_code: phaseCodeValue,
    field_type_code: fieldType,
    session_age_seconds: sessionAgeSeconds,
    hesitation_score: hesitationScore,
    typing_speed: typingSpeed,
    error_ratio: errorRatio,
    progress_rate: progressRate,
    focus_intensity: focusIntensity,
    focus_switch_rate: focusSwitchRate,
    stability_score: stabilityScore,
  }
}

function validateFeatureInputs(context = {}) {
  const errors = []
  const warnings = []
  const timeSpent = Math.max(0, toNumber(context.time_spent))
  const keystrokes = Math.max(0, toNumber(context.keystrokes))
  const backspaces = Math.max(0, toNumber(context.backspaces))
  const focusCount = Math.max(0, toNumber(context.focus_count))
  const progressRatio = toNumber(context.progress_ratio)

  if (timeSpent > 0 && keystrokes === 0) warnings.push('suspicious:time_spent_without_keystrokes')
  if (backspaces > keystrokes) warnings.push('suspicious:backspaces_exceed_keystrokes')
  if (focusCount > 0 && timeSpent === 0) warnings.push('suspicious:focus_without_time_spent')
  if (progressRatio < 0 || progressRatio > 1) errors.push('invalid:progress_ratio_out_of_range')
  if (timeSpent > 120000) warnings.push('outlier:time_spent')
  if (keystrokes > 400) warnings.push('outlier:keystrokes')

  return { valid: errors.length === 0, errors, warnings }
}

function buildFeatureVector(context = {}, scope = {}) {
  const validation = validateFeatureInputs(context)
  const featureMap = buildFeatureMap(context, scope)
  const featureNames = [...FEATURE_SPEC.base_features, ...FEATURE_SPEC.derived_features]
  const features = featureNames.map((name) => toNumber(featureMap[name]))
  const rawFeatures = {}
  const derivedFeatures = {}
  for (const name of FEATURE_SPEC.base_features) rawFeatures[name] = featureMap[name]
  for (const name of FEATURE_SPEC.derived_features) derivedFeatures[name] = featureMap[name]
  return {
    featureVersion: FEATURE_SPEC.feature_version,
    featureNames,
    features,
    featureMap,
    rawFeatures,
    derivedFeatures,
    validation,
  }
}

module.exports = {
  buildFeatureVector,
}
