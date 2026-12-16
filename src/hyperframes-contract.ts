import { z } from 'zod';

export const hyperframesProfileSchema = z.enum(['PREVIEW', 'FINAL']);
export type HyperframesProfile = z.infer<typeof hyperframesProfileSchema>;

export const hyperframesOutputSchema = z.object({
  format: z.literal('mp4'),
  fileName: z.string().min(1).max(80).regex(/^[A-Za-z0-9._-]+$/),
  width: z.number().int().min(320).max(3840).default(1280),
  height: z.number().int().min(240).max(2160).default(720),
  fps: z.number().int().min(1).max(60).default(30),
  durationSeconds: z.number().positive().max(300).optional(),
});

export const hyperframesRenderPayloadSchema = z.object({
  // Local input only. No remote URL fetches in HF-02 runtime.
  inputHtmlPath: z.string().min(1).max(500),
  output: hyperframesOutputSchema,
  profile: hyperframesProfileSchema.default('PREVIEW'),
  timeoutMs: z.number().int().min(1_000).max(600_000).default(120_000),
  maxOutputBytes: z.number().int().min(1).max(500 * 1024 * 1024).default(200 * 1024 * 1024),
  // Optional metadata for evidence/audit only; never secrets.
  metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
});
export type HyperframesRenderPayload = z.infer<typeof hyperframesRenderPayloadSchema>;

export type HyperframesRenderResult = {
  ok: boolean;
  outputPath?: string;
  bytes?: number;
  sha256?: string;
  durationSeconds?: number;
  profile?: HyperframesProfile;
  error?: string;
  evidence: {
    command: 'hyperframes';
    args: string[];
    startedAt: string;
    finishedAt: string;
    exitCode: number | null;
    signal: string | null;
    timedOut: boolean;
    stopRequested: boolean;
    killSwitchActive: boolean;
    leaseLost: boolean;
    stdoutTail: string;
    stderrTail: string;
  };
};

export function buildHyperframesCommand(payload: HyperframesRenderPayload, outAbs: string): { cmd: string; args: string[] } {
  // No shell. Args are fixed/validated; cmd is a fixed placeholder that the runtime
  // must resolve to a pinned absolute binary (fail-closed BINARY_NOT_PINNED otherwise).
  // HYPERFRAMES_BIN env override is intentionally NOT consulted.
  const cmd = 'hyperframes';
  const args = [
    'render',
    payload.inputHtmlPath,
    '--output', outAbs,
    '--width', String(payload.output.width),
    '--height', String(payload.output.height),
    '--fps', String(payload.output.fps),
  ];
  if (payload.output.durationSeconds) args.push('--duration', String(payload.output.durationSeconds));
  return { cmd, args };
}
