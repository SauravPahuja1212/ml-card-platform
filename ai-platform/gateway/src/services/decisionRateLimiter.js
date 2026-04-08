'use strict';

const config = require('../config');

const buckets = new Map();
let opCounter = 0;

function cleanup(nowMs) {
  // Periodic cleanup keeps memory bounded during long-running sessions.
  if ((opCounter % 200) !== 0) return;
  const ttlMs = Math.max(1000, config.decisionRateLimitWindowMs * 2);
  for (const [key, bucket] of buckets.entries()) {
    if (nowMs - bucket.windowStartMs > ttlMs) {
      buckets.delete(key);
    }
  }
}

function checkAndConsume({ tenantId, sessionId }) {
  if (!sessionId) {
    return { allowed: true };
  }

  const nowMs = Date.now();
  const key = `${tenantId || '*'}:${sessionId}`;
  const windowMs = Math.max(1000, config.decisionRateLimitWindowMs);
  const max = Math.max(1, config.decisionRateLimitMax);

  let bucket = buckets.get(key);
  if (!bucket || (nowMs - bucket.windowStartMs) >= windowMs) {
    bucket = { windowStartMs: nowMs, count: 0 };
  }

  bucket.count += 1;
  buckets.set(key, bucket);
  opCounter += 1;
  cleanup(nowMs);

  if (bucket.count <= max) {
    return {
      allowed: true,
      remaining: max - bucket.count,
      limit: max,
    };
  }

  return {
    allowed: false,
    limit: max,
    retryAfterMs: Math.max(0, windowMs - (nowMs - bucket.windowStartMs)),
  };
}

function _resetForTests() {
  buckets.clear();
  opCounter = 0;
}

module.exports = {
  checkAndConsume,
  _resetForTests,
};
