import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { z } from 'zod';

export const binaryManifestSchema = z.object({
  path: z.string().min(1).nullable(),
  version: z.string().min(1),
  sha256: z.string().regex(/^[a-f0-9]{64}$/).nullable(),
  source: z.string().min(1),
  license: z.string().min(1).optional(),
  approved: z.boolean().optional(),
  status: z.enum(['VERIFIED_LOCAL', 'VERIFIED_APPROVED', 'MISSING_BLOCKED', 'UNVERIFIED_BLOCKED']),
});

export const runtimeManifestSchema = z.object({
  manifestVersion: z.literal(1),
  environment: z.object({ os: z.string(), kernel: z.string().optional(), container: z.string().optional(), verifiedAt: z.string().optional() }).passthrough().optional(),
  policy: z.object({ networkIsolationRequired: z.boolean(), sandboxRequired: z.boolean(), pinnedBinariesRequired: z.boolean(), failClosed: z.boolean() }).passthrough(),
  binaries: z.record(z.string(), binaryManifestSchema),
});

export type BinaryManifest = z.infer<typeof binaryManifestSchema>;
export type RuntimeManifest = z.infer<typeof runtimeManifestSchema>;

export function loadManifest(file: string): RuntimeManifest {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  return runtimeManifestSchema.parse(raw);
}

export function sha256FileSync(file: string): string {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export function verifyBinary(name: string, entry: BinaryManifest): { ok: boolean; reason?: string } {
  if (!entry) return { ok: false, reason: `${name}:MISSING` };
  if (entry.status === 'MISSING_BLOCKED' || entry.status === 'UNVERIFIED_BLOCKED') return { ok: false, reason: `${name}:${entry.status}` };
  if (!entry.path || !entry.path.startsWith('/')) return { ok: false, reason: `${name}:PATH_NOT_ABSOLUTE` };
  if (!fs.existsSync(entry.path)) return { ok: false, reason: `${name}:PATH_MISSING` };
  if (!entry.sha256) return { ok: false, reason: `${name}:SHA256_MISSING` };
  const actual = sha256FileSync(entry.path);
  if (actual !== entry.sha256) return { ok: false, reason: `${name}:SHA256_MISMATCH` };
  if (entry.approved === false) return { ok: false, reason: `${name}:NOT_APPROVED` };
  return { ok: true };
}

export function verifyManifest(manifest: RuntimeManifest, required: string[]): { ok: boolean; errors: string[] } {
  const errors: string[] = [];
  for (const name of required) {
    const r = verifyBinary(name, manifest.binaries?.[name] as BinaryManifest);
    if (!r.ok) errors.push(r.reason ?? `${name}:UNKNOWN`);
  }
  return { ok: errors.length === 0, errors };
}
