import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import fs from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import {
  buildHyperframesCommand,
  hyperframesRenderPayloadSchema,
  type HyperframesRenderResult,
} from './hyperframes-contract.js';

export type HyperframesRuntimeOptions = {
  jobId: string;
  leaseId: string;
  workspaceRoot: string; // absolute, already validated/contained by caller
  timeoutMs?: number;
  maxOutputBytes?: number;
  heartbeatMs?: number;
  now?: () => Date;
  spawnImpl?: typeof spawn;
  isStopRequested?: () => Promise<boolean> | boolean;
  isKillSwitchActive?: () => Promise<boolean> | boolean;
  isLeaseValid?: () => Promise<boolean> | boolean;
  onHeartbeat?: () => Promise<void> | void;
};

function tail(s: string, max = 4000): string {
  return s.length <= max ? s : s.slice(-max);
}

async function sha256File(absPath: string): Promise<string> {
  return await new Promise((resolve, reject) => {
    const h = createHash('sha256');
    const s = createReadStream(absPath);
    s.on('error', reject);
    s.on('data', (chunk) => h.update(chunk));
    s.on('end', () => resolve(h.digest('hex')));
  });
}

function safeEnv(): NodeJS.ProcessEnv {
  const allow = ['PATH', 'HOME', 'LANG', 'LC_ALL', 'TMPDIR', 'TEMP', 'TMP', 'NODE_ENV', 'FFMPEG_PATH', 'HYPERFRAMES_BIN'];
  const out: NodeJS.ProcessEnv = { NODE_ENV: process.env.NODE_ENV ?? 'production' };
  for (const k of allow) {
    const v = process.env[k];
    if (typeof v === 'string' && v.length > 0) out[k] = v;
  }
  return out;
}

type RunMonitor = {
  code: number | null;
  signal: NodeJS.Signals | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  aborted?: 'STOP_REQUESTED' | 'KILL_SWITCH_ACTIVE' | 'LEASE_LOST';
};

async function runMonitoredProcess(
  cmd: string,
  args: string[],
  opts: {
    cwd: string;
    timeoutMs: number;
    heartbeatMs: number;
    spawnImpl: typeof spawn;
    isStopRequested: () => Promise<boolean> | boolean;
    isKillSwitchActive: () => Promise<boolean> | boolean;
    isLeaseValid: () => Promise<boolean> | boolean;
    onHeartbeat: () => Promise<void> | void;
  },
): Promise<RunMonitor> {
  return await new Promise<RunMonitor>((resolve) => {
    const child: ChildProcess = opts.spawnImpl(cmd, args, {
      cwd: opts.cwd,
      env: safeEnv(),
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    let finished = false;
    let timedOut = false;
    let aborted: RunMonitor['aborted'];
    let killPhase: 'term' | 'kill' | null = null;
    let hardKillTimer: NodeJS.Timeout | null = null;

    const stopChild = (reason?: RunMonitor['aborted'], phase: 'term' | 'kill' = 'term') => {
      if (reason) aborted = aborted ?? reason;
      if (killPhase === 'kill') return;
      killPhase = phase;
      try { child.kill(phase === 'kill' ? 'SIGKILL' : 'SIGTERM'); } catch { /* gone */ }
      if (phase === 'term' && !hardKillTimer) {
        hardKillTimer = setTimeout(() => stopChild(reason, 'kill'), 5_000);
        hardKillTimer.unref?.();
      }
    };

    const timeout = setTimeout(() => { timedOut = true; stopChild(undefined, 'term'); }, opts.timeoutMs);
    const heartbeat = setInterval(async () => {
      try {
        const [stop, kill, leaseOk] = await Promise.all([
          opts.isStopRequested(),
          opts.isKillSwitchActive(),
          opts.isLeaseValid(),
        ]);
        if (stop) return stopChild('STOP_REQUESTED');
        if (kill) return stopChild('KILL_SWITCH_ACTIVE');
        if (!leaseOk) return stopChild('LEASE_LOST');
        await opts.onHeartbeat();
      } catch {
        stopChild('LEASE_LOST'); // fail-closed
      }
    }, opts.heartbeatMs);

    child.stdout?.on('data', (d) => { stdout = tail(stdout + String(d)); });
    child.stderr?.on('data', (d) => { stderr = tail(stderr + String(d)); });
    child.on('error', (e) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout); clearInterval(heartbeat); if (hardKillTimer) clearTimeout(hardKillTimer);
      resolve({ code: null, signal: null, stdout, stderr: tail(stderr + `\n${String(e)}`), timedOut, aborted });
    });
    child.on('close', (code, signal) => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout); clearInterval(heartbeat); if (hardKillTimer) clearTimeout(hardKillTimer);
      resolve({ code, signal, stdout, stderr, timedOut, aborted });
    });
  });
}

export async function runHyperframesRender(
  input: unknown,
  opts: HyperframesRuntimeOptions,
): Promise<HyperframesRenderResult> {
  const startedAt = (opts.now ?? (() => new Date()))().toISOString();
  const baseEvidence = {
    command: 'hyperframes' as const,
    args: [] as string[],
    startedAt,
    finishedAt: startedAt,
    exitCode: null as number | null,
    signal: null as string | null,
    timedOut: false,
    stopRequested: false,
    killSwitchActive: false,
    leaseLost: false,
    stdoutTail: '',
    stderrTail: '',
  };

  const parsed = hyperframesRenderPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'INVALID_PAYLOAD', evidence: { ...baseEvidence, finishedAt: new Date().toISOString(), stderrTail: parsed.error.message } };
  }
  const payload = parsed.data;

  const isStop = opts.isStopRequested ?? (() => false);
  const isKill = opts.isKillSwitchActive ?? (() => false);
  const leaseOk = opts.isLeaseValid ?? (() => true);
  const onHeartbeat = opts.onHeartbeat ?? (() => undefined);

  if (await isKill()) return { ok: false, error: 'KILL_SWITCH_ACTIVE', evidence: { ...baseEvidence, finishedAt: new Date().toISOString(), killSwitchActive: true } };
  if (await isStop()) return { ok: false, error: 'STOP_REQUESTED', evidence: { ...baseEvidence, finishedAt: new Date().toISOString(), stopRequested: true } };
  if (!(await leaseOk())) return { ok: false, error: 'LEASE_LOST', evidence: { ...baseEvidence, finishedAt: new Date().toISOString(), leaseLost: true } };

  const safeName = payload.output.fileName.replace(/[^A-Za-z0-9._-]/g, '_');
  const nonce = randomUUID().replace(/[^A-Za-z0-9]/g, '').slice(0, 8);
  const finalFile = `${path.parse(safeName).name.slice(0, 48)}-${opts.jobId.slice(-12)}-${opts.leaseId.slice(-8)}-${nonce}.mp4`;
  const root = path.resolve(opts.workspaceRoot);
  const outAbs = path.resolve(root, finalFile);
  const tmpAbs = path.resolve(root, `tmp-hf-${opts.jobId}-${opts.leaseId}-${nonce}.mp4`);
  if (!outAbs.startsWith(root + path.sep) || !tmpAbs.startsWith(root + path.sep)) {
    return { ok: false, error: 'PATH_ESCAPE', evidence: { ...baseEvidence, finishedAt: new Date().toISOString() } };
  }

  await mkdir(root, { recursive: true });
  await rm(tmpAbs, { force: true });

  const { cmd, args } = buildHyperframesCommand(payload, tmpAbs);
  const timeoutMs = Math.max(1_000, Math.min(opts.timeoutMs ?? payload.timeoutMs, 600_000));
  const maxOutputBytes = Math.max(1, Math.min(opts.maxOutputBytes ?? payload.maxOutputBytes, 500 * 1024 * 1024));
  const heartbeatMs = opts.heartbeatMs ?? 1_000;

  const r = await runMonitoredProcess(cmd, args, {
    cwd: root,
    timeoutMs,
    heartbeatMs,
    spawnImpl: opts.spawnImpl ?? spawn,
    isStopRequested: isStop,
    isKillSwitchActive: isKill,
    isLeaseValid: leaseOk,
    onHeartbeat,
  });

  const evidence = {
    ...baseEvidence,
    args: args.map((a) => (a === payload.inputHtmlPath ? '<input-html>' : a === tmpAbs ? '<tmp-output>' : a)),
    finishedAt: new Date().toISOString(),
    exitCode: r.code,
    signal: r.signal,
    timedOut: r.timedOut,
    stopRequested: r.aborted === 'STOP_REQUESTED',
    killSwitchActive: r.aborted === 'KILL_SWITCH_ACTIVE',
    leaseLost: r.aborted === 'LEASE_LOST',
    stdoutTail: r.stdout,
    stderrTail: r.stderr,
  };

  if (r.aborted) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: r.aborted, evidence }; }
  if (r.timedOut) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: 'TIMEOUT', evidence }; }
  if (r.code !== 0) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: `RENDER_FAILED:${r.code ?? 'null'}`, evidence }; }

  if (await isKill()) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: 'KILL_SWITCH_ACTIVE', evidence: { ...evidence, killSwitchActive: true } }; }
  if (await isStop()) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: 'STOP_REQUESTED', evidence: { ...evidence, stopRequested: true } }; }
  if (!(await leaseOk())) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: 'LEASE_LOST', evidence: { ...evidence, leaseLost: true } }; }

  const st = await stat(tmpAbs).catch(() => null);
  if (!st || !st.isFile() || st.size <= 0) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: 'RENDER_NO_OUTPUT', evidence }; }
  if (st.size > maxOutputBytes) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: 'OUTPUT_TOO_LARGE', evidence }; }

  try {
    await fs.promises.link(tmpAbs, outAbs);
  } catch (e: any) {
    await rm(tmpAbs, { force: true }).catch(() => undefined);
    if (e?.code === 'EEXIST') return { ok: false, error: `OUTPUT_EXISTS:${finalFile}`, evidence };
    throw e;
  }
  await rm(tmpAbs, { force: true }).catch(() => undefined);
  const finalSt = await stat(outAbs);
  const sha256 = await sha256File(outAbs);

  return {
    ok: true,
    outputPath: outAbs,
    bytes: finalSt.size,
    sha256,
    profile: payload.profile,
    evidence,
  };
}
