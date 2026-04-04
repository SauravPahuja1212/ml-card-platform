'use strict';

// Feature: ai-decisioning-sidecar-platform
// Validates: Requirements 2.7, 4.5, 10.1

const { getDb } = require('../db/mongo');

let indexesCreated = false;

async function ensureIndexes(collection) {
  if (indexesCreated) return;
  await collection.createIndex({ tenantId: 1, journey: 1, timestamp: -1 });
  await collection.createIndex({ requestId: 1 }, { unique: true });
  indexesCreated = true;
}

/**
 * Inserts a decision document into the 'decisions' collection.
 * Creates compound indexes on first call.
 *
 * @param {object} decisionData
 * @param {string} decisionData.requestId
 * @param {string} decisionData.tenantId
 * @param {string} decisionData.journey
 * @param {string} [decisionData.sessionId]
 * @param {object} decisionData.context   - BehavioralMetrics
 * @param {object} decisionData.response  - { action, message, confidence, model_version }
 * @returns {object} The inserted document
 */
async function insertDecision(decisionData) {
  const db = getDb();
  const collection = db.collection('decisions');

  await ensureIndexes(collection);

  const document = {
    requestId: decisionData.requestId,
    tenantId: decisionData.tenantId,
    journey: decisionData.journey,
    sessionId: decisionData.sessionId || null,
    timestamp: new Date(),
    request: {
      context: decisionData.context,
    },
    response: {
      action: decisionData.response.action,
      message: decisionData.response.message,
      confidence: decisionData.response.confidence,
      model_version: decisionData.response.model_version,
    },
  };

  await collection.insertOne(document);

  return document;
}

// Exported for testing — allows resetting index state between tests
function _resetIndexState() {
  indexesCreated = false;
}

module.exports = { insertDecision, _resetIndexState };
