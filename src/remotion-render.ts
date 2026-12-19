/**
 * Remotion local render job (REMOTION_RENDER).
 *
 * Integrates Remotion as a local render worker behind the existing durable job
 * queue. It does NOT replace FFmpeg/Phase-G/Agnes/ClipForge; it produces a
 * rendered media artifact that can later be registered into the media library.
 *
 * Safety: STOP/kill-switch before side effects, workspace-scoped paths, no
 * arbitrary shell/JS execution from user input, validated payload, lease
 * fencing + heartbeat, idempotent job creation.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
 * Safety: STOP/kill-switch before and during side effects, workspace-scoped
 * paths, no arbitrary shell/JS execution from user input, validated payload,
 * lease fencing + heartbeat, idempotent job creation.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import fs from 'node:fs';
import { mkdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { writeAuditEvent } from '../lib/audit.js';
import { withWorkspaceTransaction } from '../lib/db.js';
import { isKillSwitchActive } from '../lib/security.js';
import { completeJob, createJob, failJob, getJob, heartbeatJob } from './jobs.js';
import { stopGateActive } from './stop-gate.js';
import { workspaceMediaPath } from './media-workspace.js';
import { registerDerivedMedia } from './media-ingest.js';

export const RENDER_PROFILES = {
  PREVIEW: { width: 854, height: 480, fps: 30, concurrency: 1, crf: 28 },
  PREVIEW_PORTRAIT: { width: 480, height: 854, fps: 30, concurrency: 1, crf: 28 },
  PRODUCTION_PORTRAIT: { width: 1080, height: 1920, fps: 30, concurrency: 1, crf: 20 },
  DRAFT: { width: 1280, height: 720, fps: 30, concurrency: 1, crf: 23 },
  PRODUCTION: { width: 1920, height: 1080, fps: 30, concurrency: 1, crf: 20 },
} as const;
export type RenderProfileName = keyof typeof RENDER_PROFILES;

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

export const remotionRenderPayload = z.object({
  compositionId: z.string().regex(SAFE_ID),
  outputName: z.string().regex(SAFE_NAME),
  /** Remotion project root relative to repo root (must be allowlisted). */
  project: z.enum(['my-video']).default('my-video'),
  profile: z.enum(['PREVIEW', 'PREVIEW_PORTRAIT', 'DRAFT', 'PRODUCTION', 'PRODUCTION_PORTRAIT']).default('DRAFT'),
  frameRange: z.object({
    start: z.number().int().min(0),
    end: z.number().int().min(0),
  }).optional(),
  /** Dynamic props passed to the composition (must be JSON-serializable). */
  inputProps: z.record(z.string(), z.unknown()).default({}),
  /** Optional authorized source media name for rights/evidence inheritance. */
  sourceMediaName: z.string().regex(SAFE_NAME).optional(),
  timeoutMs: z.number().int().min(10_000).max(3_600_000).default(900_000),
});

export type RemotionRenderPayload = z.infer<typeof remotionRenderPayload>;

function assertStop(stage: string): void {
  if (stopGateActive()) throw Object.assign(new Error('STOP_ACTIVE'), { statusCode: 409, code: 'STOP_ACTIVE', stage });
}

function repoRoot(): string {
  return process.cwd();
}

function projectRoot(payload: RemotionRenderPayload): string {
  // Allowlist prevents path traversal / arbitrary project execution.
  const root = path.resolve(repoRoot(), payload.project);
  const allowed = path.resolve(repoRoot(), 'my-video');
  if (root !== allowed) throw Object.assign(new Error('REMOTION_PROJECT_NOT_ALLOWED'), { statusCode: 400 });
  return root;
}

export function buildRemotionRenderPlan(payload: RemotionRenderPayload) {
  const profile = RENDER_PROFILES[payload.profile];
  const outFile = `${payload.outputName}.mp4`;
  const outputPath = workspaceMediaPathSafe(payload.outputName);
  return {
    compositionId: payload.compositionId,
    outputFile: outFile,
    profile,
    frameRange: payload.frameRange ?? null,
    codec: 'h264' as const,
    imageFormat: 'jpeg' as const,
    outputPath,
  };
}

/** Workspace output path (media-safe). Exported for tests. */
export function workspaceMediaPathSafe(outputName: string): string {
  // workspaceMediaPath enforces containment; we pass a filename only.
  // Caller provides workspaceId at execution time; here we only validate name.
  if (!SAFE_NAME.test(outputName)) throw Object.assign(new Error('INVALID_OUTPUT_NAME'), { statusCode: 400 });
  return `${outputName}.mp4`;
}

export async function enqueueRemotionRender(
  workspaceId: string,
  payload: unknown,
  idempotencyKey?: string | null,
): Promise<any> {
  const parsed = remotionRenderPayload.safeParse(payload);
  if (!parsed.success) throw Object.assign(new Error('INVALID_INPUT'), { statusCode: 400, issues: parsed.error.issues });
  assertStop('remotion_render.before_enqueue');
  projectRoot(parsed.data); // validate allowlist early
  const killSwitchActive = await withWorkspaceTransaction(workspaceId, (tx: any) => isKillSwitchActive(workspaceId, tx));
  if (killSwitchActive) {
    throw Object.assign(new Error('KILL_SWITCH_ACTIVE'), { statusCode: 409, code: 'KILL_SWITCH_ACTIVE' });
  }
  return createJob({
    workspaceId,
    type: 'REMOTION_RENDER',
    category: 'MEDIA',
    payload: { stage: 'queued', progress: 0, input: parsed.data },
    idempotencyKey: idempotencyKey ?? null,
    maxAttempts: 2,
    timeoutMs: parsed.data.timeoutMs,
  });
}

interface RenderResult {
  ok: boolean;
  outputPath?: string;
  bytes?: number;
  durationSeconds?: number;
  error?: string;
  sha256?: string;
  durationSeconds?: number;
  error?: string;
  mediaSourceId?: string;
}

function runProcess(cmd: string, args: string[], opts: { cwd: string; timeoutMs: number }): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd: opts.cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => { try { child.kill('SIGTERM'); } catch { /* */ } }, opts.timeoutMs);
    child.stdout.on('data', (d) => { stdout = (stdout + String(d)).slice(-8000); });
    child.stderr.on('data', (d) => { stderr = (stderr + String(d)).slice(-8000); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
    child.on('error', (err) => { clearTimeout(timer); resolve({ code: null, stdout, stderr: `${stderr}\n${err.message}`.slice(-8000) }); });
  });
}

async function ffprobeDurationSeconds(filePath: string): Promise<number | null> {
  const r = await runProcess('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', filePath], { cwd: path.dirname(filePath), timeoutMs: 30_000 });
  if (r.code !== 0) return null;
  const n = Number(String(r.stdout).trim());
  return Number.isFinite(n) ? n : null;
}

async function sha256File(filePath: string): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const h = createHash('sha256');
    const stream = createReadStream(filePath);
    stream.on('data', (chunk) => h.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(h.digest('hex')));
  });
}

const REQUIRED_PROPS: Record<string, string[]> = {
  UgcProductAd: ['productName', 'headline', 'cta'],
  AffiliateProductShowcase: ['productName', 'benefits'],
  TikTokProductShort: ['hook', 'cta'],
  InstagramReel: ['hook', 'cta'],
  YouTubeShort: ['hook', 'cta'],
  FacelessVideo: ['script'],
  CampaignRecap: ['campaignName'],
  SubtitleOverlay: ['captions'],
  ProductPriceOverlay: ['productName', 'priceLabel'],
};

function assertRequiredProps(payload: RemotionRenderPayload): void {
  const fields = REQUIRED_PROPS[payload.compositionId] ?? [];
  const missing = fields.filter((f) => {
    const v = (payload.inputProps as Record<string, unknown>)[f];
    return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
  });
  if (missing.length) {
    throw Object.assign(new Error(`MISSING_REQUIRED_PROPS:${payload.compositionId}:${missing.join(',')}`), {
      statusCode: 400, code: 'MISSING_REQUIRED_PROPS', missing,
    });
  }
}

export async function runRemotionRender(
  workspaceId: string,
  payload: RemotionRenderPayload,
): Promise<RenderResult> {
  assertStop('remotion_render.before_start');
  assertRequiredProps(payload);
  const root = projectRoot(payload);
  const plan = buildRemotionRenderPlan(payload);
  const outAbs = workspaceMediaPath(workspaceId, plan.outputPath);
  fs.mkdirSync(path.dirname(outAbs), { recursive: true });
async function assertLeaseValid(workspaceId: string, jobId: string, workerId: string, leaseId: string): Promise<boolean> {
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const rows: { id: string }[] = await tx.$queryRaw`
      SELECT id FROM "Job" WHERE id = ${jobId} AND "workspaceId" = ${workspaceId}
        AND "leaseId" = ${leaseId} AND "leaseOwner" = ${workerId}
        AND status = 'RUNNING' AND "leaseExpiresAt" > ${new Date()} FOR UPDATE
    `;
    return rows.length === 1;
  });
}

async function assertCanExecute(workspaceId: string): Promise<void> {
  assertStop('remotion_render.side_effect');
  const killSwitchActive = await withWorkspaceTransaction(workspaceId, (tx: any) => isKillSwitchActive(workspaceId, tx));
  if (killSwitchActive) {
    throw Object.assign(new Error('KILL_SWITCH_ACTIVE'), { statusCode: 409, code: 'KILL_SWITCH_ACTIVE' });
  }
}

function killChild(child: ChildProcess, signal: NodeJS.Signals = 'SIGTERM'): void {
  try { child.kill(signal); } catch { /* best effort */ }
}

async function runMonitoredProcess(
  cmd: string,
  args: string[],
  opts: { cwd: string; timeoutMs: number; workspaceId: string; jobId: string; workerId: string; leaseId: string; heartbeatMs: number },
): Promise<{ code: number | null; stdout: string; stderr: string; aborted?: string }> {
  return await new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd: opts.cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let settled = false;
    let aborted: string | undefined;

    const finish = (result: { code: number | null; stdout: string; stderr: string; aborted?: string }) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      clearInterval(monitor);
      resolve(result);
    };

    const terminate = (reason: string) => {
      if (aborted) return;
      aborted = reason;
      killChild(child, 'SIGTERM');
      setTimeout(() => killChild(child, 'SIGKILL'), 2_000).unref?.();
    };

    const timeout = setTimeout(() => {
      terminate('TIMEOUT');
    }, opts.timeoutMs);

    const monitor = setInterval(async () => {
      try {
        assertStop('remotion_render.during_execution');
        const killSwitchActive = await withWorkspaceTransaction(opts.workspaceId, (tx: any) => isKillSwitchActive(opts.workspaceId, tx));
        if (killSwitchActive) {
          terminate('KILL_SWITCH_ACTIVE');
          return;
        }
        const ok = await assertLeaseValid(opts.workspaceId, opts.jobId, opts.workerId, opts.leaseId);
        if (!ok) {
          terminate('LEASE_LOST');
          return;
        }
        const hb = await heartbeatJob(opts.jobId, opts.leaseId, opts.workerId, { workspaceId: opts.workspaceId, extendMs: opts.heartbeatMs * 3 });
        if (!hb || (hb as any).heartbeatAt == null) {
          terminate('HEARTBEAT_FAILED');
        }
      } catch (e: any) {
        terminate(String(e?.code ?? e?.message ?? 'MONITOR_FAILED').slice(0, 100));
      }
    }, opts.heartbeatMs);
    (monitor as any).unref?.();

    child.stdout.on('data', (d) => { stdout = (stdout + String(d)).slice(-8000); });
    child.stderr.on('data', (d) => { stderr = (stderr + String(d)).slice(-8000); });
    child.on('close', (code) => finish({ code, stdout, stderr, aborted }));
    child.on('error', (err) => finish({ code: null, stdout, stderr: `${stderr}\n${err.message}`.slice(-8000), aborted }));
  });
}

export async function runRemotionRender(
  workspaceId: string,
  payload: RemotionRenderPayload,
  opts: { jobId: string; workerId: string; leaseId: string; leaseTtlMs: number },
): Promise<RenderResult> {
  await assertCanExecute(workspaceId);
  assertRequiredProps(payload);
  const root = projectRoot(payload);
  const plan = buildRemotionRenderPlan(payload);
  const safeJobId = opts.jobId.replace(/[^A-Za-z0-9_-]/g, '') || 'render';
  const safeLease = opts.leaseId.replace(/[^A-Za-z0-9_-]/g, '').slice(-8) || 'lease';
  const nonce = randomUUID().replace(/[^A-Za-z0-9]/g, '').slice(0, 8);
  const finalFile = `${payload.outputName.slice(0, 24)}-${safeJobId.slice(-12)}-${safeLease}-${nonce}.mp4`;
  const outAbs = workspaceMediaPath(workspaceId, finalFile);
  const tmpAbs = workspaceMediaPath(workspaceId, `tmp-remotion-${opts.jobId}-${opts.leaseId}.mp4`);
  const mediaRoot = path.dirname(outAbs);
  await mkdir(mediaRoot, { recursive: true });
  await mkdir(path.dirname(tmpAbs), { recursive: true });
  await rm(tmpAbs, { force: true });

  // Use remotion CLI directly. No arbitrary user command/args.
  const browserExecutable = process.env.REMOTION_BROWSER_EXECUTABLE || '/usr/bin/chromium';
  const cliBin = path.join(root, 'node_modules', '@remotion', 'cli', 'remotion-cli.js');
  const cliArgs = [
    cliBin,
    'render',
    payload.compositionId,
    outAbs,
    // Root cause fix: inputProps must actually reach Remotion. Without
    // --props every composition renders its built-in placeholder text.
    tmpAbs,
    `--props=${JSON.stringify(payload.inputProps ?? {})}`,
    '--codec=h264',
    `--browser-executable=${browserExecutable}`,
    '--gl=angle',
    '--concurrency=1',
    '--image-format=jpeg',
    '--log=error',
    // Honour the selected render profile; without these overrides Remotion uses
    // the composition's native resolution (typically 1920x1080) for every profile.
    `--width=${plan.profile.width}`,
    `--height=${plan.profile.height}`,
    `--fps=${plan.profile.fps}`,
  ];
  if (payload.frameRange) {
    cliArgs.push(`--frames=${payload.frameRange.start}-${payload.frameRange.end}`);
  }

  const r = await runProcess(process.execPath, cliArgs, { cwd: root, timeoutMs: payload.timeoutMs });
  if (r.code !== 0) {
    return { ok: false, error: `REMOTION_RENDER_FAILED:${r.code ?? 'null'}:${r.stderr.slice(-500)}` };
  }
  if (!fs.existsSync(outAbs)) return { ok: false, error: 'REMOTION_RENDER_NO_OUTPUT' };
  const st = fs.statSync(outAbs);
  const durationSeconds = await ffprobeDurationSeconds(outAbs);
  return { ok: true, outputPath: outAbs, bytes: st.size, durationSeconds: durationSeconds ?? undefined };
  const r = await runMonitoredProcess(process.execPath, cliArgs, {
    cwd: root,
    timeoutMs: payload.timeoutMs,
    workspaceId,
    jobId: opts.jobId,
    workerId: opts.workerId,
    leaseId: opts.leaseId,
    heartbeatMs: Math.max(1_000, Math.floor(opts.leaseTtlMs / 3)),
  });
  if (r.aborted) {
    await rm(tmpAbs, { force: true }).catch(() => undefined);
    return { ok: false, error: r.aborted };
  }
  if (r.code !== 0) {
    await rm(tmpAbs, { force: true }).catch(() => undefined);
    return { ok: false, error: `REMOTION_RENDER_FAILED:${r.code ?? 'null'}:${r.stderr.slice(-500)}` };
  }

  await assertCanExecute(workspaceId);
  if (!(await assertLeaseValid(workspaceId, opts.jobId, opts.workerId, opts.leaseId))) {
    await rm(tmpAbs, { force: true }).catch(() => undefined);
    return { ok: false, error: 'LEASE_LOST' };
  }

  const st = await stat(tmpAbs).catch(() => null);
  if (!st || !st.isFile() || st.size <= 0) {
    await rm(tmpAbs, { force: true }).catch(() => undefined);
    return { ok: false, error: 'REMOTION_RENDER_NO_OUTPUT' };
  }

  // Workspace realpath containment before finalization.
  const outRealParent = await fs.promises.realpath(mediaRoot).catch(() => null);
  const workspaceRoot = await fs.promises.realpath(path.join(mediaRoot)).catch(() => null);
  if (!outRealParent || !workspaceRoot) {
    await rm(tmpAbs, { force: true }).catch(() => undefined);
    return { ok: false, error: 'WORKSPACE_PATH_INVALID' };
  }
  const finalRealParent = await fs.promises.realpath(path.dirname(outAbs)).catch(() => null);
  if (!finalRealParent || finalRealParent !== workspaceRoot) {
    await rm(tmpAbs, { force: true }).catch(() => undefined);
    return { ok: false, error: 'WORKSPACE_PATH_ESCAPE' };
  }

  // Atomic no-clobber finalization: unique immutable final path; never overwrite existing asset.
  try {
    await fs.promises.link(tmpAbs, outAbs);
  } catch (e: any) {
    await rm(tmpAbs, { force: true }).catch(() => undefined);
    if (e?.code === 'EEXIST') return { ok: false, error: `REMOTION_RENDER_OUTPUT_EXISTS:${finalFile}` };
    throw e;
  }
  await rm(tmpAbs, { force: true }).catch(() => undefined);
  const finalSt = await stat(outAbs);
  const sha256 = await sha256File(outAbs);
  const durationSeconds = await ffprobeDurationSeconds(outAbs);

  // Register as derived media only when an authorized source is provided.
  // Without source rights, artifact remains non-releasable render output.
  let mediaSourceId: string | undefined;
  if (payload.sourceMediaName) {
    const source = await registerDerivedMedia(workspaceId, finalFile, payload.sourceMediaName);
    mediaSourceId = source?.id;
  }

  return {
    ok: true,
    outputPath: outAbs,
    bytes: finalSt.size,
    sha256,
    durationSeconds: durationSeconds ?? undefined,
    mediaSourceId,
  };
}

export async function executeRemotionRenderJob(
  workspaceId: string,
  job: { id: string; leaseId: string; payload: unknown },
  workerId: string,
  leaseTtlMs: number,
): Promise<{ outcome: 'succeeded' | 'failed' | 'retry' | 'skipped'; error?: string }> {
  const lease = { workspaceId, leaseId: job.leaseId, workerId };
  const parsed = remotionRenderPayload.safeParse((job.payload as any)?.input ?? job.payload);
  if (!parsed.success) {
    const updated = await failJob(job.id, { error: 'REMOTION_INVALID_PAYLOAD', retryable: false }, lease);
    return { outcome: updated?.status === 'RETRY_WAIT' ? 'retry' : 'failed', error: 'REMOTION_INVALID_PAYLOAD' };
  }
  const fence = async (tx: any) => {
    const rows: { id: string }[] = await tx.$queryRaw`
      SELECT id FROM "Job" WHERE id = ${job.id} AND "workspaceId" = ${workspaceId}
        AND "leaseId" = ${job.leaseId} AND "leaseOwner" = ${workerId}
        AND status = 'RUNNING' AND "leaseExpiresAt" > ${new Date()} FOR UPDATE
    `;
    return rows.length === 1;
  };
  if (stopGateActive()) return { outcome: 'skipped' as const, error: 'STOP_ACTIVE' };
  try {
    await assertCanExecute(workspaceId);
  } catch (e: any) {
    return { outcome: 'skipped' as const, error: String(e?.code ?? e?.message ?? 'BLOCKED') };
  }
  const blocked = await withWorkspaceTransaction(workspaceId, async (tx: any) => {
    if (!(await fence(tx))) return 'lost';
    if (await isKillSwitchActive(workspaceId, tx)) return 'blocked';
    return 'ok';
  });
  if (blocked !== 'ok') return { outcome: 'skipped' as const };

  const timer = setInterval(() => {
    void heartbeatJob(job.id, job.leaseId, workerId, { workspaceId, extendMs: leaseTtlMs }).catch(() => undefined);
  }, Math.max(1_000, Math.floor(leaseTtlMs / 3)));
  (timer as any).unref?.();

  try {
    await writeAuditEvent({ workspaceId, userId: null, runId: null, type: 'remotion_render_started', actor: workerId, data: { jobId: job.id, compositionId: parsed.data.compositionId, profile: parsed.data.profile } }).catch(() => undefined);
    const result = await runRemotionRender(workspaceId, parsed.data);
    if (!result.ok) {
      const updated = await failJob(job.id, { error: result.error ?? 'REMOTION_RENDER_FAILED', retryable: false }, lease);
      await withWorkspaceTransaction(workspaceId, (tx: any) => writeAuditEvent({
        workspaceId, userId: null, runId: null, type: 'remotion_render_failed', actor: workerId, data: { jobId: job.id, error: result.error ?? null }, tx,
      })).catch(() => undefined);
      return { outcome: updated?.status === 'RETRY_WAIT' ? 'retry' : 'failed', error: result.error };
  try {
    await writeAuditEvent({ workspaceId, userId: null, runId: null, type: 'remotion_render_started', actor: workerId, data: { jobId: job.id, compositionId: parsed.data.compositionId, profile: parsed.data.profile } });
  } catch {
    // audit must not fake success; but start is best recorded before side effect
  }

  try {
    const result = await runRemotionRender(workspaceId, parsed.data, {
      jobId: job.id,
      workerId,
      leaseId: job.leaseId,
      leaseTtlMs,
    });
    if (!result.ok) {
      const error = result.error ?? 'REMOTION_RENDER_FAILED';
      const retryable = false;
      const updated = await failJob(job.id, { error, retryable }, lease);
      try {
        await withWorkspaceTransaction(workspaceId, (tx: any) => writeAuditEvent({
          workspaceId, userId: null, runId: null, type: 'remotion_render_failed', actor: workerId, data: { jobId: job.id, error }, tx,
        }));
      } catch {
        // do not mask original outcome
      }
      return { outcome: updated?.status === 'RETRY_WAIT' ? 'retry' : 'failed', error };
    }

    const settled = await withWorkspaceTransaction(workspaceId, async (tx: any) => {
      if (!(await fence(tx))) return { outcome: 'skipped' as const, error: 'LEASE_LOST' };
      const fresh: any = await getJob(job.id, workspaceId);
      const payloadOut = {
        ...((fresh?.payload ?? {}) as Record<string, unknown>),
        stage: 'completed',
        progress: 100,
        result: {
          compositionId: parsed.data.compositionId,
          profile: parsed.data.profile,
          outputPath: result.outputPath ?? null,
          bytes: result.bytes ?? null,
          durationSeconds: result.durationSeconds ?? null,
          sha256: result.sha256 ?? null,
          durationSeconds: result.durationSeconds ?? null,
          mediaSourceId: result.mediaSourceId ?? null,
          releaseStatus: 'NOT_RELEASED',
        },
      };
      await tx.job.update({ where: { id: job.id, workspaceId }, data: { payload: payloadOut } });
      await completeJob(job.id, lease, tx);
      await writeAuditEvent({
        workspaceId, userId: null, runId: null, type: 'remotion_render_completed', actor: workerId,
        data: { jobId: job.id, outputPath: result.outputPath ?? null, bytes: result.bytes ?? null, durationSeconds: result.durationSeconds ?? null },
        data: { jobId: job.id, outputPath: result.outputPath ?? null, bytes: result.bytes ?? null, sha256: result.sha256 ?? null, durationSeconds: result.durationSeconds ?? null, mediaSourceId: result.mediaSourceId ?? null },
        tx,
      });
      return { outcome: 'succeeded' as const };
    });
    return settled;
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 500) : 'REMOTION_RENDER_EXCEPTION';
    const updated = await failJob(job.id, { error: message, retryable: false }, lease).catch(() => null);
    await withWorkspaceTransaction(workspaceId, (tx: any) => writeAuditEvent({
      workspaceId, userId: null, runId: null, type: 'remotion_render_failed', actor: workerId, data: { jobId: job.id, error: message }, tx,
    })).catch(() => undefined);
    return { outcome: updated?.status === 'RETRY_WAIT' ? 'retry' : 'failed', error: message };
  } finally {
    clearInterval(timer);
    try {
      await withWorkspaceTransaction(workspaceId, (tx: any) => writeAuditEvent({
        workspaceId, userId: null, runId: null, type: 'remotion_render_failed', actor: workerId, data: { jobId: job.id, error: message }, tx,
      }));
    } catch {
      // preserve original error
    }
    return { outcome: updated?.status === 'RETRY_WAIT' ? 'retry' : 'failed', error: message };
  }
}
