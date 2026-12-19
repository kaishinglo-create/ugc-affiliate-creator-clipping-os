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
import path from 'node:path';
import { z } from 'zod';
import { writeAuditEvent } from '../lib/audit.js';
import { withWorkspaceTransaction } from '../lib/db.js';
import { isKillSwitchActive } from '../lib/security.js';
import { completeJob, createJob, failJob, getJob, heartbeatJob } from './jobs.js';
import { stopGateActive } from './stop-gate.js';
import { workspaceMediaPath } from './media-workspace.js';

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
        },
      };
      await tx.job.update({ where: { id: job.id, workspaceId }, data: { payload: payloadOut } });
      await completeJob(job.id, lease, tx);
      await writeAuditEvent({
        workspaceId, userId: null, runId: null, type: 'remotion_render_completed', actor: workerId,
        data: { jobId: job.id, outputPath: result.outputPath ?? null, bytes: result.bytes ?? null, durationSeconds: result.durationSeconds ?? null },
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
  }
}
