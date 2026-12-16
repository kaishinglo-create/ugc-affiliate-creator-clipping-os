import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import fs from 'node:fs';
import { mkdir, rm, stat, realpath } from 'node:fs/promises';
import path from 'node:path';
import { buildHyperframesCommand, hyperframesRenderPayloadSchema, type HyperframesRenderResult } from './hyperframes-contract.js';
import { buildSandboxedCommand } from './hyperframes-sandbox.js';
import {
  addPidToCgroup,
  checkCgroupHealth,
  cleanupCgroup,
  currentCgroupV2Root,
  killCgroup,
  prepareJobCgroup,
  type JobCgroup,
} from './hyperframes-resource-governance.js';
import { loadManifest, verifyManifest } from './hyperframes-manifest.js';
import { probeMp4, validateMp4Metadata } from './hyperframes-ffprobe.js';
import { HYPERFRAMES_OPT_OUT_ENV, scanHtmlForRemoteRefs } from './hyperframes-freeonly-guard.js';

export type GovernanceCallbacks = {
  isStopRequested: () => Promise<boolean> | boolean;
  checkKillSwitchActive: () => Promise<boolean> | boolean;
  isLeaseValid: () => Promise<boolean> | boolean;
  onHeartbeat: () => Promise<void> | void;
  getBudgetDecision: () => Promise<{ allowed: boolean; reason?: string }> | { allowed: boolean; reason?: string };
};

export type HyperframesRuntimeOptions = GovernanceCallbacks & {
  jobId: string;
  leaseId: string;
  workspaceRoot: string; // absolute, already validated/contained by caller
  timeoutMs?: number;
  maxOutputBytes?: number;
  heartbeatMs?: number;
  now?: () => Date;
  spawnImpl?: typeof spawn;
  allowedBinaries?: Record<string, string>; // name -> absolute path (pinned)
  enforceSandbox?: boolean; // default true; fail-closed when unavailable
  manifestPath?: string; // required in production/verified mode
  requiredManifestBinaries?: string[]; // default ['hyperframes','ffmpeg','ffprobe','chromium','bwrap','prlimit','node']
  ffprobePath?: string; // if set, validate output with ffprobe
  ffprobeConstraints?: { maxDurationSeconds?: number; allowedCodecs?: string[]; minWidth?: number; minHeight?: number };
  requireManifest?: boolean; // default true: fail-closed when manifest missing
  requireFfprobe?: boolean; // default follows requireManifest: fail-closed when ffprobe gate missing
};

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
function assertSafeId(v: string, name: string): void { if (!SAFE_ID.test(v)) throw Object.assign(new Error(`INVALID_${name}`), { code: `INVALID_${name}` }); }
function tail(s: string, max = 4000): string { return s.length <= max ? s : s.slice(-max); }
async function sha256File(absPath: string): Promise<string> {
  return await new Promise((resolve, reject) => {
    const h = createHash('sha256');
    const s = createReadStream(absPath);
    s.on('error', reject);
    s.on('data', (chunk) => h.update(chunk));
    s.on('end', () => resolve(h.digest('hex')));
  });
}

function assertGovernance(opts: HyperframesRuntimeOptions): void {
  for (const k of ['isStopRequested', 'checkKillSwitchActive', 'isLeaseValid', 'onHeartbeat', 'getBudgetDecision'] as const) {
    if (typeof opts[k] !== 'function') throw Object.assign(new Error(`GOVERNANCE_CALLBACK_REQUIRED:${k}`), { code: 'GOVERNANCE_CALLBACK_REQUIRED' });
  }
}

function assertNoRemoteRef(v: string): void {
  if (/^(https?:|data:|file:|\/\/)/i.test(v)) throw Object.assign(new Error('REMOTE_OR_ABSOLUTE_REF_BLOCKED'), { code: 'REMOTE_REF_BLOCKED' });
}

async function resolveContainedPath(root: string, candidate: string, label: string): Promise<string> {
  assertNoRemoteRef(candidate);
  if (path.isAbsolute(candidate)) throw Object.assign(new Error(`${label}_MUST_BE_WORKSPACE_RELATIVE`), { code: 'PATH_NOT_RELATIVE' });
  const rootReal = await realpath(root);
  const abs = path.resolve(rootReal, candidate);
  if (!abs.startsWith(rootReal + path.sep) && abs !== rootReal) throw Object.assign(new Error(`${label}_ESCAPES_WORKSPACE`), { code: 'PATH_ESCAPE' });
  const parentReal = await realpath(path.dirname(abs)).catch(() => null);
  if (!parentReal || (!parentReal.startsWith(rootReal + path.sep) && parentReal !== rootReal)) throw Object.assign(new Error(`${label}_PARENT_ESCAPE`), { code: 'PATH_ESCAPE' });
  const fileReal = await realpath(abs).catch(() => null);
  if (!fileReal || (!fileReal.startsWith(rootReal + path.sep) && fileReal !== rootReal)) throw Object.assign(new Error(`${label}_SYMLINK_ESCAPE`), { code: 'SYMLINK_ESCAPE' });
  return fileReal;
}

function safeEnv(isolatedHome: string, isolatedTmp: string): NodeJS.ProcessEnv {
  // Minimal env, no secrets, isolated HOME/TMP. Free-only opt-out vars always set.
  return {
    PATH: '/usr/bin:/bin',
    HOME: isolatedHome,
    TMPDIR: isolatedTmp,
    TMP: isolatedTmp,
    TEMP: isolatedTmp,
    LANG: process.env.LANG ?? 'C.UTF-8',
    LC_ALL: process.env.LC_ALL ?? 'C.UTF-8',
    NODE_ENV: process.env.NODE_ENV ?? 'production',
    ...HYPERFRAMES_OPT_OUT_ENV,
  };
}

function pinnedRuntimeEnv(manifest: ReturnType<typeof loadManifest> | undefined): NodeJS.ProcessEnv {
  // Only absolute manifest-pinned paths are forwarded to the child; otherwise omitted.
  const out: NodeJS.ProcessEnv = {};
  if (!manifest) return out;
  const chromium = manifest.binaries?.chromium?.path;
  if (chromium && path.isAbsolute(chromium)) out.HYPERFRAMES_BROWSER_PATH = chromium;
  const ffmpeg = manifest.binaries?.ffmpeg?.path;
  if (ffmpeg && path.isAbsolute(ffmpeg)) out.HYPERFRAMES_FFMPEG_PATH = ffmpeg;
  return out;
}

type RunMonitor = { code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string; timedOut: boolean; aborted?: 'STOP_REQUESTED' | 'KILL_SWITCH_ACTIVE' | 'LEASE_LOST' | 'BUDGET_BLOCKED' | 'OOM' | 'CPU_LIMIT_EXCEEDED' | 'OUTPUT_QUOTA_EXCEEDED' | 'RESOURCE_GOVERNANCE_FAILED'; };

function writableBytes(paths: string[]): number {
  let total = 0;
  const pending = [...paths];
  while (pending.length) {
    const current = pending.pop()!;
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(current, { withFileTypes: true }); } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue;
      throw error;
    }
    for (const entry of entries) {
      const abs = path.join(current, entry.name);
      try {
        const st = fs.lstatSync(abs);
        if (st.isSymbolicLink()) total += st.size;
        else if (st.isDirectory()) pending.push(abs);
        else if (st.isFile()) total += st.size;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
    }
  }
  return total;
}

async function runMonitoredProcess(cmd: string, args: string[], opts: {
  cwd: string; timeoutMs: number; heartbeatMs: number; spawnImpl: typeof spawn; env: NodeJS.ProcessEnv;
  isStopRequested: () => Promise<boolean> | boolean; checkKillSwitchActive: () => Promise<boolean> | boolean;
  isLeaseValid: () => Promise<boolean> | boolean; onHeartbeat: () => Promise<void> | void;
  getBudgetDecision: () => Promise<{ allowed: boolean; reason?: string }> | { allowed: boolean; reason?: string };
  cgroup?: JobCgroup; maxCpuSeconds?: number; maxWritableBytes: number; writablePaths: string[];
}): Promise<RunMonitor> {
  return await new Promise<RunMonitor>((resolve) => {
    const launchArgs = opts.cgroup ? ['-c', 'kill -STOP "$$"; exec "$@"', 'hf-render', cmd, ...args] : args;
    const child: ChildProcess = opts.spawnImpl(opts.cgroup ? '/bin/sh' : cmd, launchArgs, { cwd: opts.cwd, env: opts.env, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
    let stdout = ''; let stderr = ''; let finished = false; let timedOut = false; let aborted: RunMonitor['aborted'];
    let killPhase: 'term' | 'kill' | null = null; let hardKillTimer: NodeJS.Timeout | null = null;
    const stopChild = (reason?: RunMonitor['aborted'], phase: 'term' | 'kill' = 'term') => {
      if (reason) aborted = aborted ?? reason;
      if (killPhase === 'kill') return;
      killPhase = phase;
      if (opts.cgroup) {
        try { killCgroup(opts.cgroup); } catch { aborted = 'RESOURCE_GOVERNANCE_FAILED'; }
      }
      try { if (child.pid) process.kill(-child.pid, phase === 'kill' ? 'SIGKILL' : 'SIGTERM'); } catch { try { child.kill(phase === 'kill' ? 'SIGKILL' : 'SIGTERM'); } catch { /* gone */ } }
      if (phase === 'term' && !hardKillTimer) { hardKillTimer = setTimeout(() => stopChild(reason, 'kill'), 5_000); hardKillTimer.unref?.(); }
    };
    const timeout = setTimeout(() => { timedOut = true; stopChild(undefined, 'term'); }, opts.timeoutMs);
    const resourceMonitor = setInterval(() => {
      try {
        if (opts.cgroup) {
          const resourceFailure = checkCgroupHealth(opts.cgroup, { cpuMaxSeconds: opts.maxCpuSeconds! });
          if (resourceFailure) return stopChild(resourceFailure);
        }
        if (writableBytes(opts.writablePaths) > opts.maxWritableBytes) stopChild('OUTPUT_QUOTA_EXCEEDED');
      } catch { stopChild('RESOURCE_GOVERNANCE_FAILED'); }
    }, 50);
    const heartbeat = setInterval(async () => {
      try {
        const [stop, kill, leaseOk] = await Promise.all([opts.isStopRequested(), opts.checkKillSwitchActive(), opts.isLeaseValid()]);
        if (stop) return stopChild('STOP_REQUESTED');
        if (kill) return stopChild('KILL_SWITCH_ACTIVE');
        if (!leaseOk) return stopChild('LEASE_LOST');
        const b = await opts.getBudgetDecision(); if (!b.allowed) return stopChild('BUDGET_BLOCKED');
        await opts.onHeartbeat();
      } catch { stopChild('LEASE_LOST'); } // fail closed
    }, opts.heartbeatMs);
    child.once('spawn', () => {
      if (!opts.cgroup) return;
      try {
        if (!child.pid) throw new Error('CGROUP_CHILD_PID_MISSING');
        addPidToCgroup(opts.cgroup, child.pid);
        process.kill(child.pid, 'SIGCONT');
      } catch {
        stopChild('RESOURCE_GOVERNANCE_FAILED', 'kill');
      }
    });
    child.stdout?.on('data', (d) => { stdout = tail(stdout + String(d)); });
    child.stderr?.on('data', (d) => { stderr = tail(stderr + String(d)); });
    const done = (code: number | null, signal: NodeJS.Signals | null, err?: unknown) => {
      if (finished) return; finished = true;
      clearTimeout(timeout); clearInterval(heartbeat); clearInterval(resourceMonitor); if (hardKillTimer) clearTimeout(hardKillTimer);
      resolve({ code, signal, stdout, stderr: err ? tail(stderr + `\n${String(err)}`) : stderr, timedOut, aborted });
    };
    child.on('error', (e) => done(null, null, e));
    child.on('close', (code, signal) => done(code, signal));
  });
}

export async function runHyperframesRender(input: unknown, opts: HyperframesRuntimeOptions): Promise<HyperframesRenderResult> {
  const startedAt = (opts.now ?? (() => new Date()))().toISOString();
  const baseEvidence: any = { command: 'hyperframes' as const, args: [] as string[], startedAt, finishedAt: startedAt, exitCode: null as number | null, signal: null as string | null, timedOut: false, stopRequested: false, killSwitchActive: false, leaseLost: false, stdoutTail: '', stderrTail: '' };
  const finish = (partial: Partial<HyperframesRenderResult> & { ok: boolean }): HyperframesRenderResult => ({ ...partial, evidence: { ...baseEvidence, ...(partial.evidence ?? {}), finishedAt: new Date().toISOString() } } as HyperframesRenderResult);

  try { assertGovernance(opts); assertSafeId(opts.jobId, 'JOB_ID'); assertSafeId(opts.leaseId, 'LEASE_ID'); } catch (e: any) {
    return finish({ ok: false, error: String(e?.code ?? e?.message ?? 'INVALID_OPTIONS'), evidence: baseEvidence });
  }

  const parsed = hyperframesRenderPayloadSchema.safeParse(input);
  if (!parsed.success) return finish({ ok: false, error: 'INVALID_PAYLOAD', evidence: { ...baseEvidence, stderrTail: parsed.error.message } });
  const payload = parsed.data;
  try { assertNoRemoteRef(payload.inputHtmlPath); } catch (e: any) { return finish({ ok: false, error: String(e?.code ?? e?.message), evidence: baseEvidence }); }

  if (await opts.checkKillSwitchActive()) return finish({ ok: false, error: 'KILL_SWITCH_ACTIVE', evidence: { ...baseEvidence, killSwitchActive: true } });
  if (await opts.isStopRequested()) return finish({ ok: false, error: 'STOP_REQUESTED', evidence: { ...baseEvidence, stopRequested: true } });
  if (!(await opts.isLeaseValid())) return finish({ ok: false, error: 'LEASE_LOST', evidence: { ...baseEvidence, leaseLost: true } });
  { const b = await opts.getBudgetDecision(); if (!b.allowed) return finish({ ok: false, error: b.reason ?? 'BUDGET_BLOCKED', evidence: baseEvidence }); }

  const root = await realpath(path.resolve(opts.workspaceRoot));
  let inputAbs: string;
  try { inputAbs = await resolveContainedPath(root, payload.inputHtmlPath, 'INPUT'); } catch (e: any) { return finish({ ok: false, error: String(e?.code ?? e?.message), evidence: baseEvidence }); }
  const inputSt = await stat(inputAbs).catch(() => null);
  if (!inputSt?.isFile()) return finish({ ok: false, error: 'INPUT_NOT_FOUND', evidence: baseEvidence });

  // Free-only HTML content scan: block network references before sandbox/spawn.
  const MAX_SCAN_BYTES = 10 * 1024 * 1024;
  if (inputSt.size > MAX_SCAN_BYTES) return finish({ ok: false, error: 'INPUT_TOO_LARGE_FOR_SCAN', evidence: baseEvidence });
  let inputHtml: string;
  try { inputHtml = await fs.promises.readFile(inputAbs, 'utf8'); } catch { return finish({ ok: false, error: 'INPUT_SCAN_FAILED', evidence: baseEvidence }); }
  const scan = scanHtmlForRemoteRefs(inputHtml);
  if (scan.blocked) {
    const err = `REMOTE_REF_IN_HTML:${scan.kind ?? 'UNKNOWN'}`;
    return finish({ ok: false, error: err, evidence: { ...baseEvidence, stderrTail: err } });
  }

  const safeName = payload.output.fileName.replace(/[^A-Za-z0-9._-]/g, '_');
  const nonce = randomUUID().replace(/[^A-Za-z0-9]/g, '').slice(0, 8);
  const finalFile = `${path.parse(safeName).name.slice(0, 48)}-${opts.jobId.slice(-12)}-${opts.leaseId.slice(-8)}-${nonce}.mp4`;
  const outDir = path.join(root, 'out');
  const outAbs = path.resolve(outDir, finalFile);
  const tmpAbs = path.resolve(outDir, `tmp-hf-${opts.jobId.slice(-12)}-${opts.leaseId.slice(-8)}-${nonce}.mp4`);
  if (!outAbs.startsWith(outDir + path.sep) || !tmpAbs.startsWith(outDir + path.sep)) return finish({ ok: false, error: 'PATH_ESCAPE', evidence: baseEvidence });

  const isolatedHome = path.join(root, '.hf-home');
  const isolatedTmp = path.join(root, '.hf-tmp');
  await mkdir(outDir, { recursive: true });
  await mkdir(isolatedHome, { recursive: true });
  await mkdir(isolatedTmp, { recursive: true });
  await rm(tmpAbs, { force: true });

  // Mandatory manifest verification gate (fail-closed). Missing/blocked/unapproved => no render.
  const requireManifest = opts.requireManifest !== false;
  let manifestEvidence: { verified: boolean; errors: string[]; required: string[] } | undefined;
  let verifiedManifest: ReturnType<typeof loadManifest> | undefined;
  if (opts.manifestPath) {
    try {
      const manifest = loadManifest(opts.manifestPath);
      const required = opts.requiredManifestBinaries ?? ['hyperframes', 'ffmpeg', 'ffprobe', 'chromium', 'bwrap', 'prlimit', 'node'];
      const mv = await verifyManifest(manifest, required);
      manifestEvidence = { verified: mv.ok, errors: mv.errors, required };
      if (!mv.ok) return finish({ ok: false, error: `RUNTIME_NOT_VERIFIED:${mv.errors.join(',')}`, evidence: { ...(baseEvidence as any), manifest: manifestEvidence } });
      verifiedManifest = manifest;
    } catch (e: any) {
      manifestEvidence = { verified: false, errors: [String(e?.message ?? e)], required: opts.requiredManifestBinaries ?? [] };
      return finish({ ok: false, error: `RUNTIME_MANIFEST_INVALID:${String(e?.message ?? e)}`, evidence: { ...(baseEvidence as any), manifest: manifestEvidence } });
    }
  } else if (requireManifest) {
    return finish({ ok: false, error: 'RUNTIME_MANIFEST_REQUIRED', evidence: { ...(baseEvidence as any), manifest: { verified: false, errors: ['MANIFEST_PATH_MISSING'], required: opts.requiredManifestBinaries ?? [] } } });
  }

  // Command args are fixed by contract; the binary MUST be a pinned absolute path.
  // Pinning is the default (no env opt-in): from verifiedManifest or allowedBinaries; PATH lookup is forbidden.
  const { args } = buildHyperframesCommand({ ...payload, inputHtmlPath: inputAbs }, tmpAbs);
  let bin: string | undefined;
  if (opts.allowedBinaries) {
    const pinned = opts.allowedBinaries.hyperframes;
    if (!pinned || !path.isAbsolute(pinned) || !fs.existsSync(pinned)) return finish({ ok: false, error: 'BINARY_NOT_PINNED', evidence: baseEvidence });
    bin = pinned;
  }
  // When manifest is verified, executable must match manifest-pinned path (no bypass).
  if (verifiedManifest) {
    const manifestBin = verifiedManifest.binaries?.hyperframes?.path;
    if (!manifestBin || !path.isAbsolute(manifestBin)) return finish({ ok: false, error: 'BINARY_NOT_PINNED', evidence: { ...(baseEvidence as any), manifest: manifestEvidence } });
    if (bin && bin !== manifestBin) return finish({ ok: false, error: 'BINARY_PATH_MISMATCH', evidence: { ...(baseEvidence as any), manifest: manifestEvidence, expected: manifestBin } });
    if (!fs.existsSync(manifestBin)) return finish({ ok: false, error: 'BINARY_NOT_PINNED', evidence: { ...(baseEvidence as any), manifest: manifestEvidence } });
    bin = manifestBin;
  }
  if (!bin || !path.isAbsolute(bin) || !fs.existsSync(bin)) return finish({ ok: false, error: 'BINARY_NOT_PINNED', evidence: baseEvidence });

  const timeoutMs = Math.max(1_000, Math.min(opts.timeoutMs ?? payload.timeoutMs, 600_000));
  const maxOutputBytes = Math.max(1, Math.min(opts.maxOutputBytes ?? payload.maxOutputBytes, 500 * 1024 * 1024));
  const heartbeatMs = opts.heartbeatMs ?? 1_000;
  const maxCpuSeconds = Math.ceil(timeoutMs / 1000);

  const enforceSandbox = opts.enforceSandbox !== false;
  let execCmd = bin;
  let execArgs = args;
  let execEnv = safeEnv(isolatedHome, isolatedTmp);
  if (enforceSandbox) {
    try {
      const sb = buildSandboxedCommand(bin, args, {
        workspaceRoot: root, inputFile: inputAbs, outputDir: outDir, homeDir: isolatedHome, tmpDir: isolatedTmp,
        timeoutSeconds: maxCpuSeconds, maxCpuSeconds,
        maxMemoryBytes: 1024 * 1024 * 1024, maxPids: 128, maxOutputBytes, allowNetwork: false,
      });
      execCmd = sb.cmd; execArgs = sb.args; execEnv = sb.env;
    } catch (e: any) {
      return finish({ ok: false, error: `SANDBOX_UNAVAILABLE:${String(e?.code ?? e?.message ?? e)}`, evidence: baseEvidence });
    }
  }
  // Manifest-pinned browser/ffmpeg paths (only when absolute) for child env.
  execEnv = { ...execEnv, ...pinnedRuntimeEnv(verifiedManifest) };

  let cgroup: JobCgroup | undefined;
  if (enforceSandbox) {
    try {
      cgroup = prepareJobCgroup(currentCgroupV2Root(), opts.jobId, {
        cpuMax: '100000 100000',
        cpuMaxSeconds: maxCpuSeconds,
        memoryMaxBytes: 1024 * 1024 * 1024,
        pidsMax: 128,
      });
    } catch (e: any) {
      return finish({ ok: false, error: String(e?.code ?? e?.message ?? 'CGROUP_UNAVAILABLE'), evidence: baseEvidence });
    }
  }
  let r: RunMonitor;
  let cgroupCleanupError: string | undefined;
  const writablePaths = [outDir, isolatedHome, isolatedTmp];
  let maxWritableBytes: number;
  try { maxWritableBytes = writableBytes(writablePaths) + maxOutputBytes; } catch (e: any) {
    if (cgroup) {
      try { cleanupCgroup(cgroup); } catch { /* no child has started */ }
    }
    return finish({ ok: false, error: `OUTPUT_QUOTA_UNAVAILABLE:${String(e?.code ?? e?.message ?? e)}`, evidence: baseEvidence });
  }
  try {
    r = await runMonitoredProcess(execCmd, execArgs, {
      cwd: root, timeoutMs, heartbeatMs, spawnImpl: opts.spawnImpl ?? spawn, env: execEnv,
      isStopRequested: opts.isStopRequested, checkKillSwitchActive: opts.checkKillSwitchActive,
      isLeaseValid: opts.isLeaseValid, onHeartbeat: opts.onHeartbeat, getBudgetDecision: opts.getBudgetDecision,
      cgroup, maxCpuSeconds, maxWritableBytes, writablePaths,
    });
  } catch (e: any) {
    r = { code: null, signal: null, stdout: '', stderr: String(e?.message ?? e), timedOut: false, aborted: cgroup ? 'RESOURCE_GOVERNANCE_FAILED' : undefined };
  } finally {
    if (cgroup) {
      try { cleanupCgroup(cgroup); } catch (e: any) { cgroupCleanupError = String(e?.code ?? e?.message ?? 'CGROUP_CLEANUP_FAILED'); }
    }
  }
  if (cgroupCleanupError) {
    await rm(tmpAbs, { force: true }).catch(() => undefined);
    return finish({ ok: false, error: cgroupCleanupError, evidence: { ...baseEvidence, stderrTail: cgroupCleanupError } });
  }
  const evidence: any = { ...baseEvidence, args: args.map((a) => (a === inputAbs ? '<input-html>' : a === tmpAbs ? '<tmp-output>' : a)), finishedAt: new Date().toISOString(), exitCode: r.code, signal: r.signal, timedOut: r.timedOut, stopRequested: r.aborted === 'STOP_REQUESTED', killSwitchActive: r.aborted === 'KILL_SWITCH_ACTIVE', leaseLost: r.aborted === 'LEASE_LOST', oomDetected: r.aborted === 'OOM', cpuLimitExceeded: r.aborted === 'CPU_LIMIT_EXCEEDED', outputQuotaExceeded: r.aborted === 'OUTPUT_QUOTA_EXCEEDED', resourceGovernanceFailed: r.aborted === 'RESOURCE_GOVERNANCE_FAILED', stdoutTail: r.stdout, stderrTail: r.stderr };

  if (r.aborted) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: r.aborted, evidence }; }
  if (r.timedOut) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: 'TIMEOUT', evidence }; }
  if (r.code !== 0) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: `RENDER_FAILED:${r.code ?? 'null'}`, evidence }; }

  if (await opts.checkKillSwitchActive()) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: 'KILL_SWITCH_ACTIVE', evidence: { ...evidence, killSwitchActive: true } }; }
  if (await opts.isStopRequested()) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: 'STOP_REQUESTED', evidence: { ...evidence, stopRequested: true } }; }
  if (!(await opts.isLeaseValid())) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: 'LEASE_LOST', evidence: { ...evidence, leaseLost: true } }; }

  const st = await stat(tmpAbs).catch(() => null);
  if (!st || !st.isFile() || st.size <= 0) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: 'RENDER_NO_OUTPUT', evidence: { ...evidence, manifest: manifestEvidence } }; }
  if (st.size > maxOutputBytes) { await rm(tmpAbs, { force: true }).catch(() => undefined); return { ok: false, error: 'OUTPUT_TOO_LARGE', evidence: { ...evidence, manifest: manifestEvidence } }; }

  // Quality gate: ffprobe validation before finalization (fail-closed in verified/production mode)
  let quality: Record<string, unknown> | undefined;
  const ffprobeBin = opts.ffprobePath ?? (opts.allowedBinaries?.ffprobe) ?? (verifiedManifest?.binaries?.ffprobe?.path ?? undefined);
  const requireFfprobe = opts.requireFfprobe ?? requireManifest;
  if (!ffprobeBin && requireFfprobe) {
    await rm(tmpAbs, { force: true }).catch(() => undefined);
    return { ok: false, error: 'QUALITY_GATE_FFPROBE_REQUIRED', evidence: { ...evidence, manifest: manifestEvidence, releaseIntent: 'NOT_RELEASED' } };
  }
  if (ffprobeBin) {
    try {
      const meta = probeMp4(tmpAbs, { ffprobePath: ffprobeBin });
      validateMp4Metadata(meta, opts.ffprobeConstraints ?? { allowedCodecs: ['h264', 'hevc', 'vp9', 'av1'], minWidth: 1, minHeight: 1 });
      quality = { ok: true, format: meta.format, durationSeconds: meta.durationSeconds, width: meta.width, height: meta.height, fps: meta.fps, codecName: meta.codecName, sizeBytes: meta.sizeBytes, sha256: meta.sha256 };
    } catch (e: any) {
      await rm(tmpAbs, { force: true }).catch(() => undefined);
      return { ok: false, error: `QUALITY_GATE_FAILED:${String(e?.message ?? e)}`, evidence: { ...evidence, manifest: manifestEvidence, quality: { ok: false, error: String(e?.message ?? e) }, releaseIntent: 'NOT_RELEASED' } };
    }
  }

  try { await fs.promises.link(tmpAbs, outAbs); } catch (e: any) {
    await rm(tmpAbs, { force: true }).catch(() => undefined);
    if ((e as NodeJS.ErrnoException)?.code === 'EEXIST') return { ok: false, error: `OUTPUT_EXISTS:${finalFile}`, evidence: { ...evidence, manifest: manifestEvidence, quality } };
    throw e;
  }
  await rm(tmpAbs, { force: true }).catch(() => undefined);
  const finalSt = await stat(outAbs);
  const sha256 = await sha256File(outAbs);
  if (quality && typeof quality.sha256 === 'string' && quality.sha256 !== sha256) {
    await rm(outAbs, { force: true }).catch(() => undefined);
    return { ok: false, error: 'FINAL_SHA256_MISMATCH', evidence: { ...evidence, manifest: manifestEvidence, quality, bytes: finalSt.size, sha256, releaseIntent: 'NOT_RELEASED' } };
  }
  return { ok: true, outputPath: outAbs, bytes: finalSt.size, sha256, profile: payload.profile, evidence: { ...evidence, manifest: manifestEvidence, quality, releaseIntent: 'NOT_RELEASED' } };
}
