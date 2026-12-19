import { describe, expect, it } from 'vitest';
import { isSessionStoreUnavailable } from '../lib/auth.js';

describe('isSessionStoreUnavailable', () => {
  it('classifies Prisma timeout/connect codes as store unavailable', () => {
    expect(isSessionStoreUnavailable(Object.assign(new Error('timeout'), { code: 'P1001' }))).toBe(true);
    expect(isSessionStoreUnavailable(Object.assign(new Error('timeout'), { code: 'P1002' }))).toBe(true);
    expect(isSessionStoreUnavailable(Object.assign(new Error('timeout'), { code: 'P2024' }))).toBe(true);
    expect(isSessionStoreUnavailable(Object.assign(new Error('connect ETIMEDOUT 1.2.3.4:5432'), { code: 'ETIMEDOUT' }))).toBe(true);
  });

  it('classifies ETIMEDOUT/ECONNREFUSED messages', () => {
    expect(isSessionStoreUnavailable(new Error('connect ETIMEDOUT'))).toBe(true);
    expect(isSessionStoreUnavailable(new Error('connect ECONNREFUSED 127.0.0.1:5432'))).toBe(true);
  });

  it('does not classify unrelated errors as store unavailable', () => {
    expect(isSessionStoreUnavailable(new Error('unique constraint'))).toBe(false);
    expect(isSessionStoreUnavailable(Object.assign(new Error('bad input'), { code: 'P2002' }))).toBe(false);
    expect(isSessionStoreUnavailable(null)).toBe(false);
  });
});
