import { describe, expect, it, vi } from 'vitest';

vi.mock('../lib/db.js', () => ({
  withWorkspaceTransaction: vi.fn(async (_ws: string, fn: any) => fn({
    job: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  })),
  prisma: {},
}));
vi.mock('../lib/audit.js', () => ({ writeAuditEvent: vi.fn() }));
vi.mock('../lib/security.js', () => ({ isKillSwitchActive: vi.fn(async () => false) }));
vi.mock('../src/qa-trace.js', () => ({ newSpan: () => ({}), trace: (_s: any, _n: string, fn: any) => fn() }));
vi.mock('../src/stop-gate.js', () => ({ stopGateActive: () => false }));

import { createJob } from '../src/jobs.js';

describe('createJob idempotency race', () => {
  it('returns existing job when create hits P2002 (no external transaction)', async () => {
    const existing = { id: 'job-1', workspaceId: 'ws1', idempotencyKey: 'k1' };
    const tx: any = {
      job: {
        findUnique: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(existing),
        create: vi.fn().mockRejectedValue(Object.assign(new Error('Unique constraint'), { code: 'P2002' })),
      },
    };
    const { withWorkspaceTransaction } = await import('../lib/db.js');
    (withWorkspaceTransaction as any).mockImplementation(async (_ws: string, fn: any) => fn(tx));

    const result = await createJob({ workspaceId: 'ws1', type: 'WORKFLOW_RUN', payload: { a: 1 }, idempotencyKey: 'k1' } as any);
    expect(result).toEqual(existing);
    expect(tx.job.create).toHaveBeenCalledTimes(1);
  });

  it('returns existing job when create hits P2002 inside external transaction', async () => {
    const existing = { id: 'job-2', workspaceId: 'ws1', idempotencyKey: 'k2' };
    const tx: any = {
      job: {
        findUnique: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(existing),
        create: vi.fn().mockRejectedValue(Object.assign(new Error('Unique constraint'), { code: 'P2002' })),
      },
    };

    const result = await createJob({ workspaceId: 'ws1', type: 'WORKFLOW_RUN', payload: { a: 1 }, idempotencyKey: 'k2' } as any, tx);
    expect(result).toEqual(existing);
    expect(tx.job.create).toHaveBeenCalledTimes(1);
  });
});
