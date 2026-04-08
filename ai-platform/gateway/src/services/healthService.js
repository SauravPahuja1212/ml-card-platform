'use strict';

const config = require('../config');
const { getDb } = require('../db/mongo');

async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    let body = null;
    try {
      body = await response.json();
    } catch (_) {
      body = null;
    }
    return { ok: response.ok, statusCode: response.status, body };
  } catch (err) {
    return {
      ok: false,
      statusCode: null,
      error: err?.name === 'AbortError' ? `timeout_${timeoutMs}ms` : String(err?.message || 'unknown_error'),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function checkDatabase() {
  try {
    const db = getDb();
    await db.command({ ping: 1 });
    return { ok: true, status: 'ok' };
  } catch (err) {
    return { ok: false, status: 'error', error: 'Database unavailable', detail: String(err?.message || 'db_error') };
  }
}

async function checkAiServiceReadiness() {
  const readiness = await fetchWithTimeout(`${config.aiServiceUrl}/health/ready`, config.aiServiceTimeoutMs);
  if (readiness.ok) {
    return {
      ok: true,
      status: 'ok',
      source: 'ready',
      modelAvailable: readiness.body?.model_available ?? null,
      hasPolicy: readiness.body?.has_policy ?? null,
      hasDropoff: readiness.body?.has_dropoff ?? null,
      actionGatePassed: readiness.body?.action_gate_passed ?? null,
      dropoffGatePassed: readiness.body?.dropoff_gate_passed ?? null,
      policyGatePassed: readiness.body?.policy_gate_passed ?? null,
    };
  }

  const fallback = await fetchWithTimeout(`${config.aiServiceUrl}/health`, config.aiServiceTimeoutMs);
  if (fallback.ok) {
    return { ok: true, status: 'ok', source: 'health' };
  }

  return {
    ok: false,
    status: 'error',
    source: 'unavailable',
    error: readiness.error || fallback.error || 'ai_service_unavailable',
    readyStatusCode: readiness.statusCode,
    healthStatusCode: fallback.statusCode,
  };
}

async function buildReadinessReport() {
  const [db, ai] = await Promise.all([
    checkDatabase(),
    checkAiServiceReadiness(),
  ]);

  const checks = {
    database: db,
    ai_service: ai,
  };
  const requiredAi = config.readinessRequireAi !== false;
  const ready = db.ok && (!requiredAi || ai.ok);
  return {
    ready,
    checks,
    requirements: {
      database: true,
      ai_service: requiredAi,
    },
  };
}

module.exports = {
  checkDatabase,
  checkAiServiceReadiness,
  buildReadinessReport,
};

