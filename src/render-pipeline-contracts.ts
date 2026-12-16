/**
 * HF-04: versioned machine-readable contracts (Zod + TS) for render pipeline.
 * Additive/common basis for HyperFrames, Remotion, Agnes, ClipForge adapters.
 * No breaking changes to existing public interfaces.
 */
import { z } from 'zod';

export const CONTRACT_VERSION = 'hf.v1' as const;
const Version = z.literal(CONTRACT_VERSION);
const SafeId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/);
const SafeName = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/);
const RelPath = z.string().min(1).max(512).refine((p) => !p.startsWith('/') && !p.includes('..') && !p.includes('\\') && !/^[A-Za-z]+:/.test(p), 'PATH_NOT_RELATIVE');

export const RenderErrorSchema = z.object({
  version: Version,
  code: z.string().min(1).max(128),
  message: z.string().max(2000),
  retryable: z.boolean().default(false),
  stage: z.string().max(128).optional(),
  details: z.record(z.string(), z.unknown()).optional(),
});
export type RenderError = z.infer<typeof RenderErrorSchema>;

export const ResourceBudgetSchema = z.object({
  version: Version,
  timeoutMs: z.number().int().min(1000).max(3_600_000),
  maxCpuSeconds: z.number().int().min(1).max(86_400),
  maxMemoryBytes: z.number().int().min(64 * 1024 * 1024).max(16 * 1024 * 1024 * 1024),
  maxPids: z.number().int().min(16).max(4096),
  maxOutputBytes: z.number().int().min(1024).max(2 * 1024 * 1024 * 1024),
  maxTmpBytes: z.number().int().min(1024).max(2 * 1024 * 1024 * 1024).optional(),
});
export type ResourceBudget = z.infer<typeof ResourceBudgetSchema>;

export const AssetManifestSchema = z.object({
  version: Version,
  assets: z.array(z.object({
    id: SafeId,
    kind: z.enum(['image', 'video', 'audio', 'font', 'html', 'json', 'other']),
    path: RelPath,
    sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
    bytes: z.number().int().min(0).max(2 * 1024 * 1024 * 1024).optional(),
    mimeType: z.string().max(128).optional(),
  })).max(500),
});
export type AssetManifest = z.infer<typeof AssetManifestSchema>;

export const AnimationSchema = z.object({ id: SafeId, type: z.enum(['fade','slide','scale','rotate','custom']), startMs: z.number().int().min(0), durationMs: z.number().int().min(0).max(600000), props: z.record(z.string(), z.unknown()).optional() });
export const LayerSchema = z.object({ id: SafeId, type: z.enum(['video','image','text','shape','caption','audio']), assetId: SafeId.optional(), startMs: z.number().int().min(0), endMs: z.number().int().min(0), zIndex: z.number().int().min(-1000).max(1000).default(0), props: z.record(z.string(), z.unknown()).optional(), animations: z.array(AnimationSchema).max(100).default([]) });
export const SceneSchema = z.object({ id: SafeId, name: SafeName.optional(), startMs: z.number().int().min(0), endMs: z.number().int().min(0), layers: z.array(LayerSchema).max(200).default([]) });
export const AudioTrackSchema = z.object({ id: SafeId, assetId: SafeId, startMs: z.number().int().min(0).default(0), gain: z.number().min(0).max(10).default(1) });
export const CaptionTrackSchema = z.object({ id: SafeId, assetId: SafeId.optional(), language: z.string().max(16).optional(), items: z.array(z.object({ startMs: z.number().int().min(0), endMs: z.number().int().min(0), text: z.string().max(1000) })).max(5000).default([]) });
export const TimelineSchema = z.object({ durationMs: z.number().int().min(1).max(3_600_000), fps: z.number().int().min(1).max(120), width: z.number().int().min(1).max(7680), height: z.number().int().min(1).max(7680), scenes: z.array(SceneSchema).max(500), audioTracks: z.array(AudioTrackSchema).max(100).default([]), captionTracks: z.array(CaptionTrackSchema).max(50).default([]) });
export type Timeline = z.infer<typeof TimelineSchema>;

export const CompositionSchema = z.object({
  version: Version,
  id: SafeId,
  name: SafeName,
  timeline: TimelineSchema,
  assets: AssetManifestSchema.optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});
export type Composition = z.infer<typeof CompositionSchema>;

export const RenderRequestSchema = z.object({
  version: Version,
  requestId: SafeId,
  workspaceId: SafeId,
  composition: CompositionSchema,
  profile: z.enum(['PREVIEW', 'PREVIEW_PORTRAIT', 'DRAFT', 'PRODUCTION', 'PRODUCTION_PORTRAIT']),
  output: z.object({ format: z.literal('mp4'), fileName: SafeName }),
  budget: ResourceBudgetSchema,
  manifestPath: RelPath.optional(),
  idempotencyKey: z.string().min(1).max(256).optional(),
  releaseIntent: z.literal('NOT_RELEASED'),
});
export type RenderRequest = z.infer<typeof RenderRequestSchema>;

export const RenderEvidenceSchema = z.object({
  version: Version,
  requestId: SafeId,
  jobId: SafeId.optional(),
  leaseId: SafeId.optional(),
  startedAt: z.string().datetime(),
  finishedAt: z.string().datetime().optional(),
  manifest: z.record(z.string(), z.unknown()).optional(),
  quality: z.record(z.string(), z.unknown()).optional(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  bytes: z.number().int().min(0).optional(),
  releaseIntent: z.literal('NOT_RELEASED'),
});
export type RenderEvidence = z.infer<typeof RenderEvidenceSchema>;

export const QualityReportSchema = z.object({
  version: Version,
  ok: z.boolean(),
  ffprobe: z.record(z.string(), z.unknown()).optional(),
  checks: z.array(z.object({ name: z.string(), ok: z.boolean(), detail: z.string().optional() })).default([]),
  releaseIntent: z.literal('NOT_RELEASED'),
});
export type QualityReport = z.infer<typeof QualityReportSchema>;

export const RenderResultSchema = z.object({
  version: Version,
  requestId: SafeId,
  ok: z.boolean(),
  outputPath: RelPath.optional(),
  bytes: z.number().int().min(0).optional(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  evidence: RenderEvidenceSchema.optional(),
  quality: QualityReportSchema.optional(),
  error: RenderErrorSchema.optional(),
  releaseIntent: z.literal('NOT_RELEASED'),
});
export type RenderResult = z.infer<typeof RenderResultSchema>;

export const RuntimeManifestSchema = z.object({
  manifestVersion: z.literal(1),
  policy: z.object({ networkIsolationRequired: z.boolean(), sandboxRequired: z.boolean(), pinnedBinariesRequired: z.boolean(), failClosed: z.boolean() }).passthrough(),
  binaries: z.record(z.string(), z.object({ path: z.string().min(1).nullable(), version: z.string().min(1), sha256: z.string().regex(/^[a-f0-9]{64}$/).nullable(), source: z.string().min(1), license: z.string().min(1).optional(), approved: z.boolean().optional(), status: z.enum(['VERIFIED_LOCAL','VERIFIED_APPROVED','MISSING_BLOCKED','UNVERIFIED_BLOCKED']) })),
});
export type RuntimeManifest = z.infer<typeof RuntimeManifestSchema>;

export const SkillManifestSchema = z.object({
  version: Version,
  id: z.string().regex(/^HF-SKILL-\d{3}$/),
  name: SafeName,
  description: z.string().min(1).max(2000),
  skillVersion: z.string().min(1).max(32),
  inputSchema: z.string().min(1),
  outputSchema: z.string().min(1),
  resourceBudget: ResourceBudgetSchema.optional(),
  allowedTools: z.array(z.string().min(1).max(128)).max(64).default([]),
  securityBoundaries: z.array(z.string().min(1).max(256)).min(1),
  license: z.string().min(1).max(256),
  dependencies: z.array(z.string().min(1).max(128)).max(64).default([]),
});
export type SkillManifest = z.infer<typeof SkillManifestSchema>;
