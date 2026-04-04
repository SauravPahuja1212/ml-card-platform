'use strict';

const REQUIRED_VARS = ['PORT', 'MONGODB_URI', 'AI_SERVICE_URL', 'LOG_LEVEL', 'NODE_ENV', 'TENANT_AUTH_SECRET'];

for (const varName of REQUIRED_VARS) {
  if (!process.env[varName]) {
    console.error(`[config] Missing required environment variable: ${varName}`);
    process.exit(1);
  }
}

const config = Object.freeze({
  port: parseInt(process.env.PORT, 10),
  mongodbUri: process.env.MONGODB_URI,
  aiServiceUrl: process.env.AI_SERVICE_URL,
  logLevel: process.env.LOG_LEVEL,
  nodeEnv: process.env.NODE_ENV,
  tenantAuthSecret: process.env.TENANT_AUTH_SECRET,
});

module.exports = config;
