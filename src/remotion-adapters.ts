import { remotionRenderPayload, type RemotionRenderPayload } from './remotion-render.js';
import { getRemotionTemplate } from './remotion-templates.js';

export type ClipForgeRemotionRequest = {
  templateId: string;
  project?: 'my-video';
  outputName: string;
  inputProps?: Record<string, unknown>;
  idempotencyKey?: string;
  profile?: 'DRAFT' | 'PREVIEW' | 'PREVIEW_PORTRAIT' | 'PRODUCTION';
};

export type AgnesRemotionBridgeRequest = {
  taskId: string;
  templateId: string;
  outputName?: string;
  inputProps?: Record<string, unknown>;
  profile?: 'DRAFT' | 'PREVIEW' | 'PREVIEW_PORTRAIT' | 'PRODUCTION';
};

/**
 * Maps a ClipForge studio action to a validated-shape Remotion render payload.
 * Pure mapping only; does not enqueue or render.
 */
export function clipForgeToRemotionPayload(req: ClipForgeRemotionRequest): RemotionRenderPayload & { idempotencyKey?: string } {
  const template = getRemotionTemplate(req.templateId);
  if (!template) throw Object.assign(new Error('TEMPLATE_NOT_FOUND'), { code: 'TEMPLATE_NOT_FOUND' });
  if (template.status !== 'AVAILABLE') throw Object.assign(new Error('TEMPLATE_NOT_AVAILABLE'), { code: 'TEMPLATE_NOT_AVAILABLE' });
  const payload = remotionRenderPayload.parse({
    project: req.project ?? 'my-video',
    compositionId: template.compositionId,
    inputProps: { ...template.defaultProps, ...(req.inputProps ?? {}) },
    outputName: req.outputName,
    profile: req.profile ?? 'DRAFT',
  });
  return { ...payload, idempotencyKey: req.idempotencyKey };
}

/**
 * Maps an Agnes task to a Remotion render payload. Pure mapping only.
 * The Agnes taskId becomes the idempotency key to prevent duplicate renders.
 */
export function agnesTaskToRemotionPayload(req: AgnesRemotionBridgeRequest): RemotionRenderPayload & { idempotencyKey: string } {
  const template = getRemotionTemplate(req.templateId);
  if (!template) throw Object.assign(new Error('TEMPLATE_NOT_FOUND'), { code: 'TEMPLATE_NOT_FOUND' });
  if (template.status !== 'AVAILABLE') throw Object.assign(new Error('TEMPLATE_NOT_AVAILABLE'), { code: 'TEMPLATE_NOT_AVAILABLE' });
  const safeTask = String(req.taskId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60);
  if (!safeTask) throw Object.assign(new Error('INVALID_TASK_ID'), { code: 'INVALID_TASK_ID' });
  const payload = remotionRenderPayload.parse({
    project: 'my-video',
    compositionId: template.compositionId,
    inputProps: { ...template.defaultProps, ...(req.inputProps ?? {}) },
    outputName: req.outputName ?? `agnes-${safeTask}`,
    profile: req.profile ?? 'DRAFT',
  });
  return { ...payload, idempotencyKey: `agnes-remotion:${safeTask}:${template.id}` };
}

export type RemotionJobLike = {
  id: string;
  status: string;
  workspaceId?: string | null;
  payload?: unknown;
  result?: unknown;
};

export function remotionJobToMediaAssetCandidate(job: RemotionJobLike): {
  kind: 'VIDEO';
  source: 'UPLOAD';
  fileName: string;
  filePath: string;
  mimeType: 'video/mp4';
  durationSeconds: number | null;
} | null {
  if (job.status !== 'SUCCEEDED') return null;
  const result = (job.result ?? {}) as Record<string, unknown>;
  const payload = (job.payload ?? {}) as Record<string, unknown>;
  const outputPath = typeof result.outputPath === 'string' ? result.outputPath : null;
  if (!outputPath) return null;
  const name = typeof payload.outputName === 'string' && payload.outputName.trim() ? `${payload.outputName.trim()}.mp4` : `remotion-${job.id}.mp4`;
  const durationSeconds = typeof result.durationSeconds === 'number' ? result.durationSeconds : null;
  return { kind: 'VIDEO', source: 'UPLOAD', fileName: name, filePath: outputPath, mimeType: 'video/mp4', durationSeconds };
}
