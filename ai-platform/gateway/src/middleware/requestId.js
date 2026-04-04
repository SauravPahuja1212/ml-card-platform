'use strict';

const { v4: uuidv4 } = require('uuid');
const fp = require('fastify-plugin');

/**
 * Fastify plugin that generates a UUID v4 and attaches it to every inbound
 * request as req.requestId before any handler runs.
 *
 * Validates: Requirements 1.6
 */
async function requestIdPlugin(fastify) {
  fastify.addHook('onRequest', async (req) => {
    req.requestId = uuidv4();
  });
}

module.exports = fp(requestIdPlugin, {
  name: 'requestId',
});
