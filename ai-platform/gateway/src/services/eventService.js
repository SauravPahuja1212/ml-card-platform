'use strict';

// Feature: ai-decisioning-sidecar-platform
// Validates: Requirements 1.2, 1.7, 4.4, 10.1

const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db/mongo');

let indexesCreated = false;

function toNumber(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function toBool(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return fallback;
}

function normalizeFeatures(payload = {}) {
  const source = (payload && typeof payload.features === 'object' && payload.features) || payload;
  return {
    time_spent: Math.max(0, toNumber(source.time_spent)),
    keystrokes: Math.max(0, toNumber(source.keystrokes)),
    backspaces: Math.max(0, toNumber(source.backspaces)),
    focus_count: Math.max(0, toNumber(source.focus_count)),
    errors: Math.max(0, toNumber(source.errors)),
    step_index: Math.max(1, toNumber(source.step_index || 1, 1)),
    progress_ratio: Math.max(0, Math.min(1, toNumber(source.progress_ratio))),
    session_age_ms: Math.max(0, toNumber(source.session_age_ms)),
    fields_touched: Math.max(0, toNumber(source.fields_touched)),
    consecutive_valid_inputs: Math.max(0, toNumber(source.consecutive_valid_inputs)),
    phase: typeof source.phase === 'string' ? source.phase : null,
  };
}

function deriveEventLabels(eventType, normalizedInteraction) {
  const features = normalizedInteraction.features || {};
  const completion = normalizedInteraction.completed === true ? 1 : 0;
  const dropOff = normalizedInteraction.completed === false ? 1 : 0;
  const hasAssistAction = Boolean(normalizedInteraction.action_shown);
  const assistSuccess = hasAssistAction && completion === 1 ? 1 : 0;

  const keystrokes = Math.max(0, toNumber(features.keystrokes));
  const backspaces = Math.max(0, toNumber(features.backspaces));
  const timeSpent = Math.max(0, toNumber(features.time_spent));
  const errors = Math.max(0, toNumber(features.errors));
  const errorRatio = backspaces / Math.max(keystrokes, 1);
  const struggle = errorRatio >= 0.35 && timeSpent >= 8000 ? 1 : 0;
  const smoothCompletion = completion === 1 && errors <= 1 && errorRatio <= 0.12 ? 1 : 0;

  return {
    drop_off: eventType === 'drop_off' ? 1 : dropOff,
    completion,
    assist_success: assistSuccess,
    struggle,
    smooth_completion: smoothCompletion,
  };
}

function normalizeEventPayload(eventData, now) {
  const payload = (eventData && typeof eventData.payload === 'object' && eventData.payload) || {};
  const features = normalizeFeatures(payload);
  const eventType = String(eventData?.eventType || '');
  const field = typeof payload.field === 'string'
    ? payload.field
    : (typeof payload.fieldId === 'string' ? payload.fieldId : null);
  const completed = payload.completed !== undefined
    ? toBool(payload.completed, false)
    : (eventType === 'completion' ? true : (eventType === 'drop_off' ? false : false));
  const actionShown = typeof payload.action_shown === 'string'
    ? payload.action_shown
    : (typeof payload.action === 'string' ? payload.action : null);
  const actionAccepted = payload.action_accepted !== undefined
    ? toBool(payload.action_accepted, false)
    : Boolean(payload.accepted);
  const actionDismissed = payload.action_dismissed !== undefined
    ? toBool(payload.action_dismissed, false)
    : Boolean(payload.dismissed);
  const timeToComplete = payload.time_to_complete !== undefined
    ? Math.max(0, toNumber(payload.time_to_complete))
    : (payload.timeToComplete !== undefined ? Math.max(0, toNumber(payload.timeToComplete)) : null);
  const timestampInput = payload.timestamp || payload.ts;
  const timestamp = timestampInput ? new Date(timestampInput) : now;
  const safeTimestamp = Number.isNaN(timestamp.getTime()) ? now : timestamp;

  const interaction = {
    session_id: eventData.sessionId,
    field,
    timestamp: safeTimestamp.toISOString(),
    features,
    action_shown: actionShown,
    action_dismissed: actionDismissed,
    action_accepted: actionAccepted,
    completed,
    time_to_complete: timeToComplete,
  };

  const labels = deriveEventLabels(eventType, interaction);
  return { interaction, labels };
}

async function ensureIndexes(collection) {
  if (indexesCreated) return;
  await collection.createIndex({ tenantId: 1, journey: 1, timestamp: -1 });
  await collection.createIndex({ tenantId: 1, sessionId: 1 });
  await collection.createIndex({ tenantId: 1, eventType: 1, timestamp: -1 });
  await collection.createIndex({ requestId: 1 }, { unique: true });
  indexesCreated = true;
}

/**
 * Inserts an event document into the 'events' collection.
 * Creates compound indexes on first call.
 *
 * @param {object} eventData - { requestId, tenantId, journey, sessionId, eventType, payload }
 * @returns {object} The inserted document with eventId
 */
async function insertEvent(eventData) {
  const db = getDb();
  const collection = db.collection('events');

  await ensureIndexes(collection);

  const eventId = uuidv4();
  const now = new Date();
  const { interaction, labels } = normalizeEventPayload(eventData, now);
  const document = {
    eventId,
    requestId: eventData.requestId,
    tenantId: eventData.tenantId,
    journey: eventData.journey,
    sessionId: eventData.sessionId,
    eventType: eventData.eventType,
    payload: eventData.payload,
    interaction,
    labels,
    timestamp: now,
  };

  await collection.insertOne(document);

  return document;
}

// Exported for testing — allows resetting index state between tests
function _resetIndexState() {
  indexesCreated = false;
}

module.exports = { insertEvent, normalizeEventPayload, _resetIndexState };
