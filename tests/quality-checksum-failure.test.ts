import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  createReport: vi.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'report-checksum-failure', ...data })),
}));

vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return { ...actual, createReadStream: () => { throw new Error('simulated checksum I/O failure'); } };
});
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  return { ...actual, stat: async () => ({ size: 15 }) };
});
vi.mock('../src/video/clipping.js', () => ({
  probeMedia: async () => ({ streams: [
    { codecType: 'video', codecName: 'h264', width: 1280, height: 720 },
    { codecType: 'audio', codecName: 'aac' },
  ], durationSeconds: 12.5 }),
}));
vi.mock('../src/media-workspace.js', () => ({ assertWorkspaceMediaPath: (_workspaceId: string, clipPath: string) => clipPath }));
vi.mock('../lib/db.js', () => ({
  withWorkspaceTransaction: async (_workspaceId: string, fn: (tx: unknown) => unknown) => fn({ qualityReport: { create: mocks.createReport } }),
}));

import { evaluateClip } from '../src/quality-gate.js';

describe('quality checksum fail-closed regression', () => {
  it('rejects a clip when hashing fails even though all media and rights checks pass', async () => {
    const result = await evaluateClip({ workspaceId: 'ws-test', clipPath: '/tmp/clip.mp4', rightsStatus: 'AUTHORIZED' });
    expect(result.passed).toBe(false);
    expect(result.reportId).toBe('report-checksum-failure');
    expect(result.checks.filter((check) => check.key !== 'checksum').every((check) => check.passed)).toBe(true);
    expect(result.checks.find((check) => check.key === 'checksum')).toMatchObject({ passed: false });
    expect(mocks.createReport).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ passed: false, checksum: null }),
    }));
  });
});
