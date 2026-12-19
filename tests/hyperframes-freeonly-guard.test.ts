import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EventEmitter } from 'node:events';
import { runHyperframesRender } from '../src/hyperframes-runtime.js';
import { HYPERFRAMES_OPT_OUT_ENV, scanHtmlForRemoteRefs } from '../src/hyperframes-freeonly-guard.js';

type FakeChild = EventEmitter & { stdout: EventEmitter; stderr: EventEmitter; kill: (signal?: string) => boolean };

function makeSpawn(plan: { exitCode?: number; delayMs?: number; createOutput?: boolean } = {}) {
  const calls: string[][] = [];
  const envs: Array<NodeJS.ProcessEnv | undefined> = [];
  const spawnImpl: any = (_cmd: string, args: string[], options?: { env?: NodeJS.ProcessEnv }) => {
    calls.push([_cmd, ...args]);
    envs.push(options?.env);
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
    setTimeout(() => doClose(plan.exitCode ?? 0, null, true), plan.delayMs ?? 5);
    return child;
  };
  return { spawnImpl, calls, envs };
}

describe('HF-01 G45 free-only guard (fail-closed)', () => {
  let root: string;
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'hf-guard-'));
    fs.writeFileSync(path.join(root, 'in.html'), '<html><body>hello</body></html>');
  });

  const payloadFor = (inputHtmlPath: string) => ({
    inputHtmlPath,
    output: { format: 'mp4' as const, fileName: 'out.mp4', width: 1280, height: 720, fps: 30 },
    profile: 'PREVIEW' as const,
    timeoutMs: 5000,
    maxOutputBytes: 1024 * 1024,
  });

  const gov = (overrides: Record<string, unknown> = {}) => ({
    isStopRequested: () => false,
    checkKillSwitchActive: () => false,
    isLeaseValid: () => true,
    onHeartbeat: () => undefined,
    getBudgetDecision: () => ({ allowed: true }),
    allowedBinaries: { hyperframes: process.execPath },
    requireManifest: false,
    requireFfprobe: false,
    enforceSandbox: false,
    ...overrides,
  });

  it('fails closed with BINARY_NOT_PINNED when no binary is pinned (no allowedBinaries, no manifest)', async () => {
    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
    const res = await runHyperframesRender(payloadFor('in.html'), {
      jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl, ...gov({ allowedBinaries: undefined }),
    } as any);
    expect(res.ok).toBe(false);
    expect(String(res.error)).toContain('BINARY_NOT_PINNED');
    expect(calls.length).toBe(0);
  });

  it('fails closed when getBudgetDecision is missing (GOVERNANCE_CALLBACK_REQUIRED)', async () => {
    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
    const opts: any = { jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl, ...gov() };
    delete opts.getBudgetDecision;
    const res = await runHyperframesRender(payloadFor('in.html'), opts);
    expect(res.ok).toBe(false);
    expect(String(res.error)).toContain('GOVERNANCE_CALLBACK_REQUIRED');
    expect(calls.length).toBe(0);
  });

  it('blocks remote refs in HTML content before spawn (img src https)', async () => {
    fs.writeFileSync(path.join(root, 'remote-img.html'), '<html><body><img src="https://evil.test/x.png"></body></html>');
    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
    const res = await runHyperframesRender(payloadFor('remote-img.html'), {
      jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl, ...gov(),
    } as any);
    expect(res.ok).toBe(false);
    expect(String(res.error)).toContain('REMOTE_REF_IN_HTML');
    expect(res.evidence.stderrTail).toContain('REMOTE_REF_IN_HTML');
    expect(calls.length).toBe(0);
  });

  it('blocks remote refs in HTML content before spawn (css url protocol-relative)', async () => {
    fs.writeFileSync(path.join(root, 'remote-url.html'), '<html><head><style>body{background:url(//cdn.evil.test/bg.png)}</style></head><body>ok</body></html>');
    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
    const res = await runHyperframesRender(payloadFor('remote-url.html'), {
      jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl, ...gov(),
    } as any);
    expect(res.ok).toBe(false);
    expect(String(res.error)).toContain('REMOTE_REF_IN_HTML');
    expect(res.evidence.stderrTail).toContain('REMOTE_REF_IN_HTML');
    expect(calls.length).toBe(0);
  });

  it('blocks remote refs in HTML content before spawn (css @import http)', async () => {
    fs.writeFileSync(path.join(root, 'remote-import.html'), '<html><head><style>@import "http://evil.test/a.css";</style></head><body>ok</body></html>');
    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
    const res = await runHyperframesRender(payloadFor('remote-import.html'), {
      jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl, ...gov(),
    } as any);
    expect(res.ok).toBe(false);
    expect(String(res.error)).toContain('REMOTE_REF_IN_HTML');
    expect(res.evidence.stderrTail).toContain('REMOTE_REF_IN_HTML');
    expect(calls.length).toBe(0);
  });

  it('allows local hello template with pinned binary and injects all opt-out env vars', async () => {
    fs.writeFileSync(path.join(root, 'hello.html'), '<html><body><h1>hello</h1></body></html>');
    const { spawnImpl, calls, envs } = makeSpawn({ createOutput: true });
    const res = await runHyperframesRender(payloadFor('hello.html'), {
      jobId: 'job1', leaseId: 'lease1', workspaceRoot: root, spawnImpl, ...gov(),
    } as any);
    expect(res.ok).toBe(true);
    expect(calls.length).toBe(1);
    const env = envs[0];
    expect(env).toBeTruthy();
    for (const [k, v] of Object.entries(HYPERFRAMES_OPT_OUT_ENV)) {
      expect(env?.[k]).toBe(v);
      expect(v).toBe('1');
    }
    expect(Object.keys(HYPERFRAMES_OPT_OUT_ENV).length).toBe(6);
  });

  it('scanHtmlForRemoteRefs unit cases: data URI allowed, http in plain text not blocked', () => {
    expect(scanHtmlForRemoteRefs('<img src="data:image/png;base64,AAAA">')).toEqual({ blocked: false });
    // Limitation: scheme detection is context-bound (attributes/CSS/JS calls only).
    // A bare URL in visible text is not a network reference and is not blocked.
    expect(scanHtmlForRemoteRefs('<p>Visit http://example.com for info</p>')).toEqual({ blocked: false });
    expect(scanHtmlForRemoteRefs('<a href="file:///etc/passwd">x</a>').blocked).toBe(true);
    expect(scanHtmlForRemoteRefs('<style>@import "https://evil.test/a.css";</style>').blocked).toBe(true);
    expect(scanHtmlForRemoteRefs('<script>fetch("https://evil.test/data")</script>').blocked).toBe(true);
    expect(scanHtmlForRemoteRefs('<script>import("//evil.test/mod.js")</script>').blocked).toBe(true);
    expect(scanHtmlForRemoteRefs('<img src=https://evil.test/x.png>').blocked).toBe(true);
    // kinds never include the URL itself
    const r = scanHtmlForRemoteRefs('<img src="https://evil.test/x.png">');
    expect(r.blocked).toBe(true);
    expect(String(r.kind)).not.toContain('evil.test');
  });
});
