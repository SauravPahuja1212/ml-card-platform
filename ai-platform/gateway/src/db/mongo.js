'use strict';

const { MongoClient } = require('mongodb');
const config = require('../config');
const logger = require('../middleware/logger');

const MAX_ATTEMPTS = 5;
const INITIAL_DELAY_MS = 1000;

let client = null;
let db = null;

/**
 * Connects to MongoDB with exponential backoff retry.
 * Max 5 attempts, starting at 1s delay, doubling each attempt.
 * Throws if all attempts fail.
 */
async function connectDb() {
  let delay = INITIAL_DELAY_MS;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      client = new MongoClient(config.mongodbUri);
      await client.connect();
      // Extract db name from URI (e.g. mongodb://host:port/ai-platform)
      const dbName = new URL(config.mongodbUri).pathname.replace(/^\//, '') || 'ai-platform';
      db = client.db(dbName);
      logger.info({ dbName }, 'MongoDB connected');
      return;
    } catch (err) {
      logger.error(
        { attempt, maxAttempts: MAX_ATTEMPTS, err: err.message },
        'MongoDB connection failed'
      );

      if (attempt === MAX_ATTEMPTS) {
        throw new Error(
          `Failed to connect to MongoDB after ${MAX_ATTEMPTS} attempts: ${err.message}`
        );
      }

      await sleep(delay);
      delay *= 2;
    }
  }
}

/**
 * Returns the connected database instance.
 * Throws if connectDb() has not been called yet.
 */
function getDb() {
  if (!db) {
    throw new Error('Database not connected. Call connectDb() first.');
  }
  return db;
}

/**
 * Closes the MongoDB connection gracefully.
 */
async function closeDb() {
  if (client) {
    await client.close();
    client = null;
    db = null;
    logger.info('MongoDB connection closed');
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { connectDb, getDb, closeDb };
