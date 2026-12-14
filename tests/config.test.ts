import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig, resolveTrustProxy } from '../src/config.js';

const KEYS = ['APP_ENV', 'NODE_ENV', 'DATABASE_URL', 'SESSION_JWT_SECRET', 'TRUST_PROXY', 'PORT', 'CORS_ORIGIN'];
const saved: Record<string, string | undefined> = {};
const LONG_SECRET = 'x'.repeat(40);

beforeEach(() => {
  for (const key of KEYS) {
    saved[key] = process.env[key];
    delete process.env[key];
  }
  process.env.APP_ENV = 'test';
  process.env.SESSION_JWT_SECRET = LONG_SECRET;
});

afterEach(() => {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

describe('resolveTrustProxy', () => {
  it('is fail-closed when unset or invalid', () => {
    expect(resolveTrustProxy(undefined)).toBe(false);
    expect(resolveTrustProxy('')).toBe(false);
    expect(resolveTrustProxy('yes')).toBe(false);
    expect(resolveTrustProxy('loopback-extra')).toBe(false);
  });

  it('accepts explicit loopback, hop count and trust-all values', () => {
    expect(resolveTrustProxy('loopback')).toBe('loopback');
    expect(resolveTrustProxy('2')).toBe(2);
    expect(resolveTrustProxy('true')).toBe(true);
    expect(resolveTrustProxy('1')).toBe(true);
  });
});

describe('loadConfig', () => {
  it('requires a 32+ char session secret in every environment', () => {
    delete process.env.SESSION_JWT_SECRET;
    expect(() => loadConfig()).toThrow(/SESSION_JWT_SECRET/);
    process.env.SESSION_JWT_SECRET = 'short';
    expect(() => loadConfig()).toThrow(/SESSION_JWT_SECRET/);
    process.env.SESSION_JWT_SECRET = LONG_SECRET;
    expect(() => loadConfig()).not.toThrow();
  });

  it('requires DATABASE_URL in production but not in development', () => {
    process.env.APP_ENV = 'production';
    delete process.env.DATABASE_URL;
    expect(() => loadConfig()).toThrow(/DATABASE_URL/);
    process.env.APP_ENV = 'development';
    expect(() => loadConfig()).not.toThrow();
    process.env.APP_ENV = 'production';
    process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/db';
    expect(() => loadConfig()).not.toThrow();
  });

  it('defaults port and CORS origin safely', () => {
    const config = loadConfig();
    expect(config.port).toBe(3000);
    expect(config.corsOrigin).toBe('http://localhost:5173');
    expect(config.sessionSecret).toBe(LONG_SECRET);
  });
});
