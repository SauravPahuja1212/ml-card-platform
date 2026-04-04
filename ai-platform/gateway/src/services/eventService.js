'use strict';

// Feature: ai-decisioning-sidecar-platform
// Validates: Requirements 1.2, 1.7, 4.4, 10.1

const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db/mongo');

let indexesCreated = false;

async function ensureIndexes(collection) {
  if (indexesCreated) return;
  await collection.createIndex({ tenantId: 1, journey: 1, timestamp: -1 });
  await collection.createIndex({ tenantId: 1, sessionId: 1 });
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
  const document = {
    eventId,
    requestId: eventData.requestId,
    tenantId: eventData.tenantId,
    journey: eventData.journey,
    sessionId: eventData.sessionId,
    eventType: eventData.eventType,
    payload: eventData.payload,
    timestamp: new Date(),
  };

  await collection.insertOne(document);

  return document;
}

// Exported for testing — allows resetting index state between tests
function _resetIndexState() {
  indexesCreated = false;
}

module.exports = { insertEvent, _resetIndexState };
