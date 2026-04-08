'use strict';

const REQUIRED_VARS = ['PORT', 'MONGODB_URI', 'AI_SERVICE_URL', 'LOG_LEVEL', 'NODE_ENV', 'TENANT_AUTH_SECRET'];

for (const varName of REQUIRED_VARS) {
  if (!process.env[varName]) {
    console.error(`[config] Missing required environment variable: ${varName}`);
    process.exit(1);
  }
}

function toInt(value, fallback) {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function toBool(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback;
  const normalized = String(value).toLowerCase();
  if (['1', 'true', 'yes', 'y', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'n', 'off'].includes(normalized)) return false;
  return fallback;
}

const config = Object.freeze({
  port: toInt(process.env.PORT, 3000),
  mongodbUri: process.env.MONGODB_URI,
  aiServiceUrl: process.env.AI_SERVICE_URL,
  logLevel: process.env.LOG_LEVEL,
  nodeEnv: process.env.NODE_ENV,
  tenantAuthSecret: process.env.TENANT_AUTH_SECRET,
  aiServiceTimeoutMs: toInt(process.env.AI_SERVICE_TIMEOUT_MS, 3000),
  readinessRequireAi: toBool(process.env.READINESS_REQUIRE_AI, true),
  decisionRateLimitMax: toInt(process.env.DECISION_RATE_LIMIT_MAX, 30),
  decisionRateLimitWindowMs: toInt(process.env.DECISION_RATE_LIMIT_WINDOW_MS, 10000),
});

module.exports = config;
