'use strict';

const fastify = require('fastify');
const cors = require('@fastify/cors');
const config = require('./config');
const logger = require('./middleware/logger');
const requestIdPlugin = require('./middleware/requestId');
const tenantAuthPlugin = require('./middleware/tenantAuth');

const { connectDb, closeDb } = require('./db/mongo');

const eventsRoutes = require('./routes/events');
const decisionRoutes = require('./routes/decision');
const healthRoutes = require('./routes/health');
const analyticsRoutes = require('./routes/analytics');

function buildServer() {
  const app = fastify({
    logger,
    disableRequestLogging: false,
  });

  // CORS — allow the demo app (and any localhost origin) to call the gateway
  app.register(cors, {
    origin: true, // reflect the request origin for localhost dev
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Tenant-ID', 'X-API-Key'],
    credentials: false,
  });

  // Register request ID plugin — attaches req.requestId before any handler
  app.register(requestIdPlugin);

  // Register tenant auth plugin — validates X-Tenant-ID and X-API-Key headers
  app.register(tenantAuthPlugin);

  // Register route plugins
  app.register(eventsRoutes);
  app.register(decisionRoutes);
  app.register(healthRoutes);
  app.register(analyticsRoutes);

  return app;
}

async function start() {
  const app = buildServer();

  try {
    await connectDb();

    await app.listen({ port: config.port, host: '0.0.0.0' });
    logger.info({ port: config.port }, 'Gateway listening');
  } catch (err) {
    logger.error({ err }, 'Failed to start gateway');
    process.exit(1);
  }

  async function shutdown(signal) {
    logger.info({ signal }, 'Shutdown signal received');
    try {
      await app.close();
      await closeDb();
      logger.info('Gateway shut down gracefully');
    } catch (err) {
      logger.error({ err }, 'Error during shutdown');
    }
    process.exit(0);
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

// Only start the server when this file is run directly
if (require.main === module) {
  start();
}

module.exports = { buildServer };
