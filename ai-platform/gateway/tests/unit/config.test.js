'use strict';

const { describe, test, expect, beforeEach, afterEach } = require('@jest/globals');

const REQUIRED_VARS = ['PORT', 'MONGODB_URI', 'AI_SERVICE_URL', 'LOG_LEVEL', 'NODE_ENV', 'TENANT_AUTH_SECRET'];

const BASE_ENV = {
  PORT: '3000',
  MONGODB_URI: 'mongodb://localhost:27017/test',
  AI_SERVICE_URL: 'http://localhost:8000',
  LOG_LEVEL: 'info',
  NODE_ENV: 'test',
  TENANT_AUTH_SECRET: 'test-secret-key',
};

describe('config startup validation', () => {
  let originalEnv;
  let exitSpy;
  let errorSpy;

  beforeEach(() => {
    originalEnv = { ...process.env };
    exitSpy = jest.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('process.exit called');
    });
    errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    process.env = originalEnv;
    exitSpy.mockRestore();
    errorSpy.mockRestore();
    // Clear the require cache so config.js re-evaluates on next require
    jest.resetModules();
  });

  test('loads successfully when all required env vars are present', () => {
    Object.assign(process.env, BASE_ENV);
    expect(() => require('../../src/config')).not.toThrow();
  });

  for (const missingVar of REQUIRED_VARS) {
    test(`calls process.exit(1) and logs descriptive error when ${missingVar} is missing`, () => {
      // Set all vars except the one under test
      const env = { ...BASE_ENV };
      delete env[missingVar];
      // Clear the var from process.env too
      delete process.env[missingVar];
      Object.assign(process.env, env);

      expect(() => require('../../src/config')).toThrow('process.exit called');
      expect(exitSpy).toHaveBeenCalledWith(1);
      // The error message should name the missing variable
      expect(errorSpy).toHaveBeenCalledWith(
        expect.stringContaining(missingVar)
      );
    });
  }

  test('exports a frozen config object', () => {
    Object.assign(process.env, BASE_ENV);
    const config = require('../../src/config');
    expect(Object.isFrozen(config)).toBe(true);
  });

  test('parses PORT as an integer', () => {
    Object.assign(process.env, { ...BASE_ENV, PORT: '4000' });
    const config = require('../../src/config');
    expect(config.port).toBe(4000);
    expect(typeof config.port).toBe('number');
  });
});
