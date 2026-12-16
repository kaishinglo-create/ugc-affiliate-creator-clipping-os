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

describe('HF-02 hyperframes runtime (hardened)', () => {
  let root: string;
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-rt-'));
    fs.writeFileSync(path.join(root, 'in.html'), '<html><body>ok</body></html>');
  });

  const basePayload = {
    inputHtmlPath: 'in.html',
    output: { format: 'mp4' as const, fileName: 'out.mp4', width: 1280, height: 720, fps: 30 },
    profile: 'PREVIEW' as const,
    timeoutMs: 5000,
    maxOutputBytes: 1024 * 1024,
  };
  const gov = () => ({ isStopRequested: () => false, checkKillSwitchActive: () => false, isLeaseValid: () => true, onHeartbeat: () => undefined, getBudgetDecision: () => ({ allowed: true }), allowedBinaries: { hyperframes: process.execPath }, requireManifest: false, requireFfprobe: false, enforceSandbox: false });

  it('validates payload schema (no remote/invalid names)', () => {
    expect(hyperframesRenderPayloadSchema.safeParse(basePayload).success).toBe(true);
    expect(hyperframesRenderPayloadSchema.safeParse({ ...basePayload, output: { ...basePayload.output, fileName: '../x.mp4' } }).success).toBe(false);
  });

  it('fails closed when governance callbacks are missing', async () => {
    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
    const res = await runHyperframesRender(basePayload, { jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl } as any);
    expect(res.ok).toBe(false);
    expect(String(res.error)).toContain('GOVERNANCE_CALLBACK_REQUIRED');
    expect(calls.length).toBe(0);
  });

  it('fails closed by default when manifest is missing (production path)', async () => {
    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
    const res = await runHyperframesRender(basePayload, { jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl, isStopRequested: () => false, checkKillSwitchActive: () => false, isLeaseValid: () => true, onHeartbeat: () => undefined, getBudgetDecision: () => ({ allowed: true }), enforceSandbox: false } as any);
    expect(res.ok).toBe(false);
    expect(String(res.error)).toContain('RUNTIME_MANIFEST_REQUIRED');
    expect(calls.length).toBe(0);
  });

  it('blocks render when manifest marks hyperframes MISSING_BLOCKED (fail-closed)', async () => {
    const manifest = path.join(root, 'manifest.json');
    fs.writeFileSync(manifest, JSON.stringify({
      manifestVersion: 1,
      policy: { networkIsolationRequired: true, sandboxRequired: true, pinnedBinariesRequired: true, failClosed: true },
      binaries: {
        hyperframes: { path: null, version: '0.10.46', sha256: null, source: 'npm', license: 'Apache-2.0', approved: false, status: 'MISSING_BLOCKED' },
        ffmpeg: { path: '/usr/bin/ffmpeg', version: 'x', sha256: '0'.repeat(64), source: 'test', license: 'x', approved: true, status: 'VERIFIED_LOCAL' },
        ffprobe: { path: '/usr/bin/ffprobe', version: 'x', sha256: '0'.repeat(64), source: 'test', license: 'x', approved: true, status: 'VERIFIED_LOCAL' },
        chromium: { path: '/usr/bin/chromium', version: 'x', sha256: '0'.repeat(64), source: 'test', license: 'x', approved: true, status: 'VERIFIED_LOCAL' },
        bwrap: { path: '/usr/bin/bwrap', version: 'x', sha256: '0'.repeat(64), source: 'test', license: 'x', approved: true, status: 'VERIFIED_LOCAL' },
        prlimit: { path: '/usr/bin/prlimit', version: 'x', sha256: '0'.repeat(64), source: 'test', license: 'x', approved: true, status: 'VERIFIED_LOCAL' },
        node: { path: process.execPath, version: process.version, sha256: '0'.repeat(64), source: 'test', license: 'MIT', approved: true, status: 'VERIFIED_LOCAL' },
      }
    }));
    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
    const res = await runHyperframesRender(basePayload, { jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl, ...gov(), manifestPath: manifest });
    expect(res.ok).toBe(false);
    expect(String(res.error)).toContain('RUNTIME_NOT_VERIFIED');
    expect(String(res.error)).toContain('MISSING_BLOCKED');
    expect(calls.length).toBe(0);
  });

  it('blocks remote/absolute input paths and escapes', async () => {
    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
    const r1 = await runHyperframesRender({ ...basePayload, inputHtmlPath: 'https://evil.test/in.html' }, { jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl, ...gov() });
    expect(r1.ok).toBe(false);
    expect(String(r1.error)).toMatch(/REMOTE|PATH_NOT_RELATIVE|INVALID_PAYLOAD/);
    const r2 = await runHyperframesRender({ ...basePayload, inputHtmlPath: '../etc/passwd' }, { jobId: 'job2', leaseId: 'lease2', workspaceRoot: root, spawnImpl, ...gov() });
    expect(r2.ok).toBe(false);
    expect(calls.length).toBe(0);
  });

  it('blocks before execution when STOP or kill-switch is active', async () => {
    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
    const stop = await runHyperframesRender(basePayload, { jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl, ...gov(), isStopRequested: () => true });
    expect(stop.error).toBe('STOP_REQUESTED');
    const kill = await runHyperframesRender(basePayload, { jobId: 'job2', leaseId: 'lease2', workspaceRoot: root, spawnImpl, ...gov(), checkKillSwitchActive: () => true });
    expect(kill.error).toBe('KILL_SWITCH_ACTIVE');
    expect(calls.length).toBe(0);
  });

  it('fails on lease loss before finalization (no output)', async () => {
    const { spawnImpl } = makeSpawn({ createOutput: true, delayMs: 5 });
    let leaseChecks = 0;
    const res = await runHyperframesRender(basePayload, {
      jobId: 'job3', leaseId: 'lease3', workspaceRoot: root, spawnImpl, ...gov(),
      isLeaseValid: () => { leaseChecks++; return leaseChecks <= 1; },
    });
    expect(res.ok).toBe(false);
    expect(['LEASE_LOST', 'STOP_REQUESTED', 'KILL_SWITCH_ACTIVE']).toContain(res.error);
    const files = fs.readdirSync(root).filter(f => f.endsWith('.mp4') && !f.startsWith('tmp-'));
    expect(files.length).toBe(0);
  });

  it('produces SHA256/bytes evidence and never overwrites existing output', async () => {
    const { spawnImpl: spawnA } = makeSpawn({ createOutput: true });
    const resA = await runHyperframesRender(basePayload, { jobId: 'jobA', leaseId: 'leaseA', workspaceRoot: root, spawnImpl: spawnA, ...gov() });
    expect(resA.ok).toBe(true);
    expect(resA.bytes).toBeGreaterThan(0);
    expect(String(resA.sha256)).toMatch(/^[a-f0-9]{64}$/);
    expect(resA.outputPath && fs.existsSync(resA.outputPath)).toBe(true);

    const { spawnImpl: spawnB } = makeSpawn({ createOutput: true });
    const resB = await runHyperframesRender(basePayload, { jobId: 'jobB', leaseId: 'leaseB', workspaceRoot: root, spawnImpl: spawnB, ...gov() });
    expect(resB.ok).toBe(true);
    expect(resB.outputPath).not.toBe(resA.outputPath);
    expect(fs.existsSync(resA.outputPath!)).toBe(true);
    expect(fs.existsSync(resB.outputPath!)).toBe(true);
  });
});
