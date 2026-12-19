import { afterEach, describe, expect, it, vi } from 'vitest';

// Simulate an unreadable STOP path (EACCES). The authoritative gate must treat
// an ambiguous filesystem error as STOP ACTIVE, never as permission to execute.
vi.mock('node:fs', async () => {
  const actual = await vi.importActual<typeof import('node:fs')>('node:fs');
  return {
    ...actual,
    statSync: (..._args: any[]) => {
      const error: any = new Error('permission denied');
      error.code = 'EACCES';
      throw error;
    },
  };
});

describe('STOP gate fail-closed on filesystem errors', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('treats EACCES on the STOP path as active with STOP_CHECK_FAILED', async () => {
    const { stopGateStatus, stopGateActive, assertStopClear, stopPathExists } = await import('../src/stop-gate.js');
    const status = stopGateStatus();
    expect(status).toMatchObject({ active: true, reason: 'STOP_CHECK_FAILED' });
    expect(stopGateActive()).toBe(true);
    expect(() => assertStopClear('failclosed-test')).toThrow('STOP_ACTIVE:failclosed-test');
    expect(() => stopPathExists('/any/path')).toThrow();
  });
});
