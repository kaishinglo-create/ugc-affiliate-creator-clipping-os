import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { runHyperframesRender } from '../src/hyperframes-runtime.js';
import { hyperframesRenderPayloadSchema } from '../src/hyperframes-contract.js';

type FakeChild = EventEmitter & { stdout: EventEmitter; stderr: EventEmitter; kill: (signal?: string) => boolean };

function makeSpawn(plan: { exitCode?: number; delayMs?: number; createOutput?: boolean; signal?: string } = {}) {
  const calls: string[][] = [];
  const spawnImpl: any = (_cmd: string, args: string[]) => {
    calls.push([_cmd, ...args]);
    const child = new EventEmitter() as FakeChild;
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    let closed = false;
    const doClose = (code: number | null, signal: string | null, create = false) => {
      if (closed) return;
      closed = true;
      const outIdx = args.indexOf('--output') + 1;
      const out = outIdx > 0 ? args[outIdx] : null;
      if (create && plan.createOutput && out && !fs.existsSync(out)) {
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, Buffer.from('fake-mp4'));
      }
      child.emit('close', code, signal);
    };
    child.kill = ((signal?: string) => { setTimeout(() => doClose(null, signal ?? 'SIGTERM', false), 1); return true; }) as any;
    setTimeout(() => doClose(plan.exitCode ?? 0, plan.signal ?? null, true), plan.delayMs ?? 5);
    return child;
  };
  return { spawnImpl, calls };
}

describe('HF-02 hyperframes runtime', () => {
  let root: string;
  beforeEach(() => { root = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-rt-')); });

  const payload = {
    inputHtmlPath: '/tmp/in.html',
    output: { format: 'mp4' as const, fileName: 'out.mp4', width: 1280, height: 720, fps: 30 },
    profile: 'PREVIEW' as const,
    timeoutMs: 5000,
    maxOutputBytes: 1024 * 1024,
  };

  it('validates payload schema', () => {
    expect(hyperframesRenderPayloadSchema.safeParse(payload).success).toBe(true);
    expect(hyperframesRenderPayloadSchema.safeParse({ ...payload, output: { ...payload.output, fileName: '../x.mp4' } }).success).toBe(false);
  });

  it('blocks before execution when STOP is active', async () => {
    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
    const res = await runHyperframesRender(payload, {
      jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl,
      isStopRequested: () => true,
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('STOP_REQUESTED');
    expect(calls.length).toBe(0);
  });

  it('blocks before execution when kill-switch is active', async () => {
    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
    const res = await runHyperframesRender(payload, {
      jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl,
      isKillSwitchActive: () => true,
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('KILL_SWITCH_ACTIVE');
    expect(calls.length).toBe(0);
  });

  it('fails on lease loss before finalization (no output)', async () => {
    const { spawnImpl } = makeSpawn({ createOutput: true, delayMs: 5 });
    let leaseChecks = 0;
    const res = await runHyperframesRender(payload, {
      jobId: 'job2', leaseId: 'lease2', workspaceRoot: root, spawnImpl,
      isLeaseValid: () => { leaseChecks++; return leaseChecks <= 1; }, // valid during run, lost before finalize
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('LEASE_LOST');
    const files = fs.readdirSync(root).filter(f => f.endsWith('.mp4') && !f.startsWith('tmp-'));
    expect(files.length).toBe(0);
  });

  it('produces SHA256/bytes evidence and does not overwrite existing output', async () => {
    const { spawnImpl: spawnA } = makeSpawn({ createOutput: true });
    const resA = await runHyperframesRender(payload, {
      jobId: 'jobA', leaseId: 'leaseA', workspaceRoot: root, spawnImpl: spawnA,
    });
    expect(resA.ok).toBe(true);
    expect(resA.bytes).toBeGreaterThan(0);
    expect(String(resA.sha256)).toMatch(/^[a-f0-9]{64}$/);
    expect(resA.outputPath && fs.existsSync(resA.outputPath)).toBe(true);

    const { spawnImpl: spawnB } = makeSpawn({ createOutput: true });
    const resB = await runHyperframesRender(payload, {
      jobId: 'jobB', leaseId: 'leaseB', workspaceRoot: root, spawnImpl: spawnB,
    });
    expect(resB.ok).toBe(true);
    expect(resB.outputPath).not.toBe(resA.outputPath);
    expect(fs.existsSync(resA.outputPath!)).toBe(true);
    expect(fs.existsSync(resB.outputPath!)).toBe(true);
  });

  it('fails on timeout', async () => {
    // never auto-closes; only closes when killed
    const calls: string[][] = [];
    const spawnImpl: any = (_cmd: string, args: string[]) => {
      calls.push([_cmd, ...args]);
      const child = new EventEmitter() as any;
      child.stdout = new EventEmitter();
      child.stderr = new EventEmitter();
      let closed = false;
      child.kill = ((signal?: string) => { if (closed) return true; closed = true; setTimeout(() => child.emit('close', null, signal ?? 'SIGTERM'), 1); return true; }) as any;
      return child;
    };
    const res = await runHyperframesRender({ ...payload, timeoutMs: 1000 }, {
      jobId: 'jobT', leaseId: 'leaseT', workspaceRoot: root, spawnImpl, timeoutMs: 30,
    });
    expect(res.ok).toBe(false);
    expect(res.error).toBe('TIMEOUT');
    expect(res.evidence.timedOut).toBe(true);
  });
});
