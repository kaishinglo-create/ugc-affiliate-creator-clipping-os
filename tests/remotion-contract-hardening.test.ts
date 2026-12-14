import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { describe, it, expect, beforeAll, afterAll, vi, beforeEach } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { claimDueJobs } from '../src/jobs.js';

type FakeChild = EventEmitter & { stdout: EventEmitter; stderr: EventEmitter; kill: (signal?: string) => boolean; pid?: number };

let nextSpawnPlan: ((args: string[]) => { exitCode?: number; delayMs?: number; createOutput?: boolean }) | null = null;
const spawnCalls: string[][] = [];

vi.mock('node:child_process', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:child_process')>();
  return {
    ...actual,
    spawn: (cmd: string, args: string[]) => {
      spawnCalls.push([cmd, ...args]);
      const child = new EventEmitter() as FakeChild;
      child.stdout = new EventEmitter();
      child.stderr = new EventEmitter();
      child.pid = 999999;
      child.kill = vi.fn(() => true);
      const plan = nextSpawnPlan?.(args) ?? { exitCode: 0, delayMs: 10, createOutput: true };
      const outIdx = args.indexOf('render') >= 0 ? args.indexOf('render') + 2 : -1;
      const outPath = outIdx >= 0 ? args[outIdx] : null;
      setTimeout(() => {
        if (plan.createOutput && outPath) {
          fs.mkdirSync(path.dirname(outPath), { recursive: true });
          fs.writeFileSync(outPath, Buffer.from('fake-mp4-output'));
        }
        child.emit('close', plan.exitCode ?? 0);
      }, plan.delayMs ?? 10);
      return child as any;
    },
  };
});

import { executeRemotionRenderJob, remotionRenderPayload } from '../src/remotion-render.js';

describe('remotion contract hardening regressions', () => {
  let app: any;
  let workspaceId = '';
  const cleanupIds: string[] = [];

  beforeAll(async () => {
    process.env.UGC_STOP_FILE = `/tmp/opencode/ugc-stop-clear-${randomUUID()}`;
    fs.rmSync(process.env.UGC_STOP_FILE, { force: true });
    app = await buildServer();
    const id = randomUUID().slice(0, 12);
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/signup',
      payload: { email: `remhard-${id}@example.test`, password: `Rem-${id}-pw`, name: 'Rem Hard', workspaceName: 'Rem Hard', workspaceSlug: `remhard-${id}` },
    });
    expect(res.statusCode).toBe(201);
    workspaceId = res.json().workspace.id;
  });

  beforeEach(() => {
    spawnCalls.length = 0;
    nextSpawnPlan = null;
    const clear = `/tmp/opencode/ugc-stop-clear-${randomUUID()}`;
    fs.rmSync(clear, { force: true });
    process.env.UGC_STOP_FILE = clear;
  });

  afterAll(async () => {
    if (cleanupIds.length) {
      await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.deleteMany({ where: { id: { in: cleanupIds } } })).catch(() => undefined);
    }
    if (app) await app.close();
    await prisma.$disconnect();
  });

  async function makeRunningJob(input: any) {
    const payload = remotionRenderPayload.parse(input);
    const idempotencyKey = `hard-${randomUUID()}`;
    const created = await withWorkspaceTransaction(workspaceId, async (tx: any) => tx.job.create({
      data: {
        workspaceId,
        type: 'REMOTION_RENDER',
        status: 'QUEUED',
        category: 'MEDIA',
        payload: { stage: 'queued', progress: 0, input: payload },
        idempotencyKey,
        attempts: 0,
        maxAttempts: 2,
        runAt: new Date(Date.now() - 1000),
        timeoutAt: new Date(Date.now() + payload.timeoutMs),
      },
    }));
    cleanupIds.push(created.id);
    const workerId = `rem-hard-${created.id.slice(-6)}`;
    const claimed = await claimDueJobs(workspaceId, workerId, { now: new Date(), limit: 50, leaseTtlMs: 60_000, types: ['REMOTION_RENDER'] });
    const found = claimed.find((j: any) => j.id === created.id);
    if (!found) throw new Error(`job not claimed: ${created.id}`);
    return { ...found, _workerId: workerId };
  }

  it('fails when render process exits without output (no fake success)', async () => {
    nextSpawnPlan = () => ({ exitCode: 0, delayMs: 10, createOutput: false });
    const job = await makeRunningJob({ compositionId: 'CtaVideo', outputName: `noout-${randomUUID().slice(0, 8)}`, profile: 'PREVIEW', inputProps: {} });
    const res = await executeRemotionRenderJob(workspaceId, { id: job.id, leaseId: job.leaseId!, payload: job.payload }, job._workerId, 60_000);
    expect(res.outcome).toBe('failed');
    expect(String(res.error)).toContain('REMOTION_RENDER_NO_OUTPUT');
  });

  it('marks failed on nonzero exit and does not auto-release', async () => {
    nextSpawnPlan = () => ({ exitCode: 2, delayMs: 10, createOutput: false });
    const job = await makeRunningJob({ compositionId: 'CtaVideo', outputName: `badexit-${randomUUID().slice(0, 8)}`, profile: 'PREVIEW', inputProps: {} });
    const res = await executeRemotionRenderJob(workspaceId, { id: job.id, leaseId: job.leaseId!, payload: job.payload }, job._workerId, 60_000);
    expect(res.outcome).toBe('failed');
    const stored: any = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.findUnique({ where: { id: job.id, workspaceId } }));
    expect(stored.status).not.toBe('SUCCEEDED');
    expect(JSON.stringify(stored.payload)).not.toMatch(/"releaseStatus":"RELEASED"/);
  });

  it('refuses when STOP is active before execution (no side effect)', async () => {
    nextSpawnPlan = () => ({ exitCode: 0, delayMs: 10, createOutput: true });
    const job = await makeRunningJob({ compositionId: 'CtaVideo', outputName: `stop-${randomUUID().slice(0, 8)}`, profile: 'PREVIEW', inputProps: {} });
    const stopFile = `/tmp/opencode/ugc-stop-active-${randomUUID()}`;
    fs.writeFileSync(stopFile, 'STOP');
    process.env.UGC_STOP_FILE = stopFile;
    const res = await executeRemotionRenderJob(workspaceId, { id: job.id, leaseId: job.leaseId!, payload: job.payload }, job._workerId, 60_000);
    expect(['skipped', 'failed']).toContain(res.outcome);
    expect(spawnCalls.length).toBe(0);
    fs.rmSync(stopFile, { force: true });
  });

  it('fails on lease loss before finalization (no completion)', async () => {
    nextSpawnPlan = () => ({ exitCode: 0, delayMs: 10, createOutput: true });
    const job = await makeRunningJob({ compositionId: 'CtaVideo', outputName: `lease-${randomUUID().slice(0, 8)}`, profile: 'PREVIEW', inputProps: {} });
    await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.update({ where: { id: job.id, workspaceId }, data: { leaseId: 'stolen-lease' } }));
    const res = await executeRemotionRenderJob(workspaceId, { id: job.id, leaseId: job.leaseId!, payload: job.payload }, job._workerId, 60_000);
    expect(['failed', 'skipped']).toContain(res.outcome);
    const stored: any = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.findUnique({ where: { id: job.id, workspaceId } }));
    expect(stored.status).not.toBe('SUCCEEDED');
  });

  it('uses job/lease-specific temp output path (same-outputName collision-safe)', async () => {
    nextSpawnPlan = () => ({ exitCode: 0, delayMs: 10, createOutput: true });
    const name = `same-${randomUUID().slice(0, 8)}`;
    const job = await makeRunningJob({ compositionId: 'CtaVideo', outputName: name, profile: 'PREVIEW', inputProps: {} });
    await executeRemotionRenderJob(workspaceId, { id: job.id, leaseId: job.leaseId!, payload: job.payload }, job._workerId, 60_000);
    const renderArgs = spawnCalls.find((a) => a.includes('render'));
    expect(renderArgs).toBeTruthy();
    const outArg = renderArgs!.find((a) => typeof a === 'string' && a.includes('tmp-remotion-'));
    expect(outArg).toContain(job.id);
    expect(outArg).toContain(job.leaseId!);
  });

  it('stores evidence and remains NOT_RELEASED on success', async () => {
    nextSpawnPlan = () => ({ exitCode: 0, delayMs: 10, createOutput: true });
    const job = await makeRunningJob({ compositionId: 'CtaVideo', outputName: `ok-${randomUUID().slice(0, 8)}`, profile: 'PREVIEW', inputProps: {} });
    const res = await executeRemotionRenderJob(workspaceId, { id: job.id, leaseId: job.leaseId!, payload: job.payload }, job._workerId, 60_000);
    expect(res.outcome).toBe('succeeded');
    const stored: any = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.findUnique({ where: { id: job.id, workspaceId } }));
    expect(stored.status).toBe('SUCCEEDED');
    expect(stored.payload?.result?.releaseStatus).toBe('NOT_RELEASED');
    expect(String(stored.payload?.result?.sha256)).toMatch(/^[a-f0-9]{64}$/);
    expect(Number(stored.payload?.result?.bytes)).toBeGreaterThan(0);
  });

  it('two jobs with identical outputName produce distinct immutable assets with valid evidence', async () => {
    nextSpawnPlan = () => ({ exitCode: 0, delayMs: 10, createOutput: true });
    const sameName = `dup-${randomUUID().slice(0, 8)}`;
    const jobA = await makeRunningJob({ compositionId: 'CtaVideo', outputName: sameName, profile: 'PREVIEW', inputProps: { a: 1 } });
    const resA = await executeRemotionRenderJob(workspaceId, { id: jobA.id, leaseId: jobA.leaseId!, payload: jobA.payload }, jobA._workerId, 60_000);
    expect(resA.outcome).toBe('succeeded');

    nextSpawnPlan = () => ({ exitCode: 0, delayMs: 10, createOutput: true });
    const jobB = await makeRunningJob({ compositionId: 'CtaVideo', outputName: sameName, profile: 'PREVIEW', inputProps: { b: 2 } });
    expect(jobB.id).not.toBe(jobA.id);
    const resB = await executeRemotionRenderJob(workspaceId, { id: jobB.id, leaseId: jobB.leaseId!, payload: jobB.payload }, jobB._workerId, 60_000);
    expect(resB.error).toBeUndefined();
    expect(resB.outcome).toBe('succeeded');

    const storedA: any = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.findUnique({ where: { id: jobA.id, workspaceId } }));
    const storedB: any = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.findUnique({ where: { id: jobB.id, workspaceId } }));
    const pathA = String(storedA.payload?.result?.outputPath || '');
    const pathB = String(storedB.payload?.result?.outputPath || '');
    expect(pathA).not.toBe(pathB);
    expect(fs.existsSync(pathA)).toBe(true);
    expect(fs.existsSync(pathB)).toBe(true);
    expect(String(storedA.payload?.result?.sha256)).toMatch(/^[a-f0-9]{64}$/);
    expect(String(storedB.payload?.result?.sha256)).toMatch(/^[a-f0-9]{64}$/);
    expect(Number(storedA.payload?.result?.bytes)).toBeGreaterThan(0);
    expect(Number(storedB.payload?.result?.bytes)).toBeGreaterThan(0);
  });
});
