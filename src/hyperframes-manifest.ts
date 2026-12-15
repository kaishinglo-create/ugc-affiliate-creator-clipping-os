import fs from 'node:fs';
import { createHash } from 'node:crypto';

export type BinaryManifest = { path: string | null; version: string; sha256: string | null; source: string; status: string };
export type RuntimeManifest = { manifestVersion: number; binaries: Record<string, BinaryManifest>; policy?: { failClosed?: boolean } };

export function loadManifest(file: string): RuntimeManifest {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as RuntimeManifest;
}

export function sha256FileSync(file: string): string {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

export function verifyBinary(name: string, entry: BinaryManifest): { ok: boolean; reason?: string } {
  if (!entry || entry.status === 'MISSING_BLOCKED') return { ok: false, reason: `${name}:MISSING_BLOCKED` };
  if (!entry.path || !fs.existsSync(entry.path)) return { ok: false, reason: `${name}:PATH_MISSING` };
  if (!entry.sha256) return { ok: false, reason: `${name}:SHA256_MISSING` };
  const actual = sha256FileSync(entry.path);
  if (actual !== entry.sha256) return { ok: false, reason: `${name}:SHA256_MISMATCH` };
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
