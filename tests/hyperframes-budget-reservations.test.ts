import { describe, expect, it, vi } from 'vitest';
import {
  hyperframesBudgetDecisionTx,
  hyperframesReservationAmounts,
  releaseHyperframesBudgetTx,
  reserveHyperframesBudgetTx,
  settleHyperframesBudgetTx,
} from '../src/hyperframes-budget-reservations.js';
import { failJob } from '../src/jobs.js';

vi.mock('../lib/db.js', () => ({ withWorkspaceTransaction: vi.fn(), prisma: {} }));

const MiB = 1024 * 1024;
const payload = {
  stage: 'queued',
  progress: 0,
  input: {
    render: {
      timeoutMs: 120_000,
      maxOutputBytes: 200 * MiB,
      output: { width: 1280, height: 720 },
    },
  },
};

describe('HyperFrames workspace budget reservations', () => {
  it('derives conservative, bounded resource amounts from the validated job payload', () => {
    expect(hyperframesReservationAmounts(payload)).toEqual({
      reservedCpuMs: 120_000,
      reservedMemBytes: 256 * MiB + 1280 * 720 * 16,
      reservedDiskBytes: 200 * MiB,
    });
    expect(() => hyperframesReservationAmounts({ input: { render: { timeoutMs: 0 } } }))
      .toThrow('HYPERFRAMES_BUDGET_INPUT_INVALID');
  });

  it('reserves one workspace/job attempt idempotently and fails closed on quota denial', async () => {
    const calls: unknown[][] = [];
    const tx = {
      $queryRaw: vi.fn(async (_strings: TemplateStringsArray, ...values: unknown[]) => {
        calls.push(values);
        return [{ allowed: true, reservationId: 'reservation-1', reason: null }] as any[];
      }),
    };
    const result = await reserveHyperframesBudgetTx(tx, 'workspace-1', 'job-1', 2, payload);
    expect(result).toEqual({
      allowed: true,
      reservation: {
        reservationId: 'reservation-1',
        idempotencyKey: 'job-1:2',
        reservedCpuMs: 120_000,
        reservedMemBytes: 256 * MiB + 1280 * 720 * 16,
        reservedDiskBytes: 200 * MiB,
      },
    });
    expect(calls[0]).toContain('job-1:2');

    tx.$queryRaw.mockResolvedValueOnce([{
      allowed: false,
      reservationId: null,
      reason: 'WORKSPACE_RENDER_DISK_QUOTA_EXCEEDED',
    }]);
    await expect(reserveHyperframesBudgetTx(tx, 'workspace-1', 'job-2', 1, payload))
      .resolves.toEqual({ allowed: false, reason: 'WORKSPACE_RENDER_DISK_QUOTA_EXCEEDED' });
  });

  it('settles, releases and checks only the matching workspace attempt reservation', async () => {
    const tx = { $queryRaw: vi.fn(async (..._args: unknown[]) => [] as any[]) };
    tx.$queryRaw.mockResolvedValueOnce([{ settled: true }]);
    await settleHyperframesBudgetTx(tx, 'workspace-1', 'job-1', 2, 1234);
    expect(tx.$queryRaw.mock.calls[0]?.[2]).toBe('job-1:2');

    tx.$queryRaw.mockResolvedValueOnce([{ released: true }]);
    await releaseHyperframesBudgetTx(tx, 'workspace-1', 'job-1', 2);
    expect(tx.$queryRaw.mock.calls[1]?.[2]).toBe('job-1:2');

    tx.$queryRaw.mockResolvedValueOnce([{ status: 'RELEASED' }]);
    await expect(hyperframesBudgetDecisionTx(tx, 'workspace-1', 'job-1', 2))
      .resolves.toEqual({ allowed: false, reason: 'HYPERFRAMES_BUDGET_RESERVATION_UNAVAILABLE' });
  });

  it('releases the attempt reservation atomically when the existing job engine retries a failure', async () => {
    const tx = {
      job: {
        findFirst: vi.fn(async () => ({
          id: 'job-1',
          workspaceId: 'workspace-1',
          type: 'HYPERFRAMES_RENDER',
          status: 'RUNNING',
          attempts: 1,
          maxAttempts: 2,
          leaseId: 'lease-1',
          leaseOwner: 'worker-1',
          leaseExpiresAt: new Date(Date.now() + 60_000),
        })),
        updateMany: vi.fn(async () => ({ count: 1 })),
        findUnique: vi.fn(async () => ({ id: 'job-1', status: 'RETRY_WAIT' })),
      },
      $queryRaw: vi.fn(async (..._args: unknown[]) => [{ released: true }] as any[]),
    };
    const result = await failJob(
      'job-1',
      { error: 'RENDER_FAILED', retryable: true },
      { workspaceId: 'workspace-1', workerId: 'worker-1', leaseId: 'lease-1' },
      tx,
    );
    expect(result.status).toBe('RETRY_WAIT');
    expect(tx.$queryRaw).toHaveBeenCalledOnce();
    expect(String(tx.$queryRaw.mock.calls[0]?.[0])).toContain('release_hyperframes_render_budget');
  });
});
