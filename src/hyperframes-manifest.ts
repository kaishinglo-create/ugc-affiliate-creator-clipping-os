import { createReadStream } from 'node:fs';
import fs from 'node:fs';
import { stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { z } from 'zod';

export const MAX_RUNTIME_BINARY_HASH_BYTES = 512 * 1024 * 1024;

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

async function sha256RegularFile(file: string): Promise<{ sha256: string; bytes: number }> {
  const fileStat = await stat(file);
  if (!fileStat.isFile()) throw new Error('NOT_REGULAR_FILE');
  if (fileStat.size > MAX_RUNTIME_BINARY_HASH_BYTES) throw new Error('FILE_TOO_LARGE');

  const hash = createHash('sha256');
  let bytes = 0;
  for await (const chunk of createReadStream(file)) {
    bytes += chunk.length;
    if (bytes > MAX_RUNTIME_BINARY_HASH_BYTES) throw new Error('FILE_TOO_LARGE');
    hash.update(chunk);
  }
  if (bytes !== fileStat.size) throw new Error('FILE_SIZE_CHANGED');
  return { sha256: hash.digest('hex'), bytes };
}

export async function verifyBinary(name: string, entry: BinaryManifest | undefined): Promise<{ ok: boolean; reason?: string }> {
  if (!entry) return { ok: false, reason: `${name}:MISSING` };
  if (entry.status === 'MISSING_BLOCKED' || entry.status === 'UNVERIFIED_BLOCKED') return { ok: false, reason: `${name}:${entry.status}` };
  if (!entry.path || !entry.path.startsWith('/')) return { ok: false, reason: `${name}:PATH_NOT_ABSOLUTE` };
  if (!entry.sha256) return { ok: false, reason: `${name}:SHA256_MISSING` };
  if (entry.approved === false) return { ok: false, reason: `${name}:NOT_APPROVED` };
  let actual: { sha256: string; bytes: number };
  try {
    actual = await sha256RegularFile(entry.path);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    if (reason === 'NOT_REGULAR_FILE') return { ok: false, reason: `${name}:NOT_REGULAR_FILE` };
    if (reason === 'FILE_TOO_LARGE') return { ok: false, reason: `${name}:FILE_TOO_LARGE` };
    if (reason === 'FILE_SIZE_CHANGED') return { ok: false, reason: `${name}:FILE_SIZE_CHANGED` };
    return { ok: false, reason: `${name}:PATH_UNREADABLE` };
  }
  if (actual.sha256 !== entry.sha256) return { ok: false, reason: `${name}:SHA256_MISMATCH` };
  return { ok: true };
}

export async function verifyManifest(manifest: RuntimeManifest, required: string[]): Promise<{ ok: boolean; errors: string[] }> {
  const errors: string[] = [];
  for (const name of required) {
    const result = await verifyBinary(name, manifest.binaries?.[name]);
    if (!result.ok) errors.push(result.reason ?? `${name}:UNKNOWN`);
  }
  return { ok: errors.length === 0, errors };
}
