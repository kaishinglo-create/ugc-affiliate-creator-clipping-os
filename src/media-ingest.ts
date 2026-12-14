/**
 * Phase G media ingestion: persistent, workspace-scoped media sources with
 * checksums, rights metadata and safe storage paths.
 */
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { mkdir, writeFile, unlink, stat } from 'node:fs/promises';
import { isIP } from 'node:net';
import { dirname } from 'node:path';
import { withWorkspaceTransaction } from '../lib/db.js';
import { probeMedia } from './video/clipping.js';
import { assertWorkspaceMediaPath, mediaUploadLimitBytes, workspaceMediaPath, workspaceMediaRoot } from './media-workspace.js';

const ALLOWED_MIME = new Set(['video/mp4', 'video/webm', 'video/quicktime', 'audio/wav', 'audio/mpeg', 'audio/ogg']);
const ALLOWED_RIGHTS = new Set(['AUTHORIZED', 'RESTRICTED', 'UNKNOWN']);

type RightsOrigin = 'upload' | 'url' | 'derived' | 'manual';

export interface RightsManifest {
  version: 1;
  contentSha256: string;
  rightsStatus: string;
  origin: RightsOrigin;
  licenseNote: string | null;
  sourceUrl: string | null;
  inheritedFrom: { mediaSourceId: string; name: string; contentSha256: string } | null;
  updatedAt: string;
}

function rightsError(message: string, statusCode = 403): Error {
  return Object.assign(new Error(message), { statusCode, code: message });
}

export function buildRightsManifest(input: {
  contentSha256: string;
  rightsStatus: string;
  origin: RightsOrigin;
  licenseNote?: unknown;
  sourceUrl?: unknown;
  inheritedFrom?: { mediaSourceId: string; name: string; contentSha256: string } | null;
}): RightsManifest {
  const rights = rightsStatus(input.rightsStatus);
  const manifest: RightsManifest = {
    version: 1,
    contentSha256: String(input.contentSha256 ?? ''),
    rightsStatus: rights,
    origin: input.origin,
    licenseNote: input.licenseNote ? String(input.licenseNote).slice(0, 2_000) : null,
    sourceUrl: input.sourceUrl ? String(input.sourceUrl).slice(0, 2_000) : null,
    inheritedFrom: input.inheritedFrom ?? null,
    updatedAt: new Date().toISOString(),
  };
  if (!/^[a-f0-9]{64}$/.test(manifest.contentSha256)) throw rightsError('RIGHTS_MANIFEST_INVALID', 400);
  if (!['upload', 'url', 'derived', 'manual'].includes(manifest.origin)) throw rightsError('RIGHTS_MANIFEST_INVALID', 400);
  if (manifest.origin === 'derived') {
    if (!manifest.inheritedFrom?.mediaSourceId || !manifest.inheritedFrom?.name || !/^[a-f0-9]{64}$/.test(manifest.inheritedFrom.contentSha256)) {
      throw rightsError('RIGHTS_MANIFEST_INVALID', 400);
    }
  }
  return manifest;
}

function validateRightsManifest(source: any): RightsManifest {
  const manifest = source?.rightsManifest as RightsManifest | null | undefined;
  if (!manifest || typeof manifest !== 'object') throw rightsError('RIGHTS_MANIFEST_MISSING');
  if (manifest.version !== 1) throw rightsError('RIGHTS_MANIFEST_INVALID');
  if (manifest.contentSha256 !== source.sha256) throw rightsError('RIGHTS_MANIFEST_SHA_MISMATCH');
  if (manifest.rightsStatus !== source.rightsStatus) throw rightsError('RIGHTS_MANIFEST_STATUS_MISMATCH');
  if (!['upload', 'url', 'derived', 'manual'].includes(String(manifest.origin))) throw rightsError('RIGHTS_MANIFEST_INVALID');
  if (manifest.origin === 'derived') {
    const inh = manifest.inheritedFrom;
    if (!inh?.mediaSourceId || !inh?.name || !/^[a-f0-9]{64}$/.test(String(inh.contentSha256 ?? ''))) {
      throw rightsError('RIGHTS_MANIFEST_INVALID');
    }
  }
  return manifest;
}

function normalizeName(name: unknown): string {
  const value = String(name ?? '').trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value) || value.includes('..')) {
    throw Object.assign(new Error('INVALID_MEDIA_NAME'), { statusCode: 400 });
  }
  return value;
}

function rightsStatus(value: unknown): string {
  const status = String(value ?? 'UNKNOWN').toUpperCase();
  return ALLOWED_RIGHTS.has(status) ? status : 'UNKNOWN';
}

export function validateSourceUrl(value: unknown): string {
  const raw = String(value ?? '').trim();
  if (!raw || raw.length > 2_000) throw Object.assign(new Error('INVALID_SOURCE_URL'), { statusCode: 400 });
  let url: URL;
  try { url = new URL(raw); } catch { throw Object.assign(new Error('INVALID_SOURCE_URL'), { statusCode: 400 }); }
  if (!['http:', 'https:'].includes(url.protocol)) throw Object.assign(new Error('INVALID_SOURCE_URL'), { statusCode: 400 });
  const host = url.hostname.toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');
  if (url.username || url.password) throw Object.assign(new Error('INVALID_SOURCE_URL'), { statusCode: 400 });
  const octets = host.split('.').map(Number);
  const blockedIp = isIP(host) === 6 || (isIP(host) === 4 && (
    octets[0] === 0 || octets[0] >= 224 ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
    (octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127) ||
    (octets[0] === 198 && [18, 19].includes(octets[1]))
  ));
  if (blockedIp || host.endsWith('.localhost') || host.endsWith('.local') || host === 'localhost' || host === '0.0.0.0' || /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) {
    throw Object.assign(new Error('SSRF_BLOCKED'), { statusCode: 400 });
  }
  // Registration only: any future downloader must independently validate DNS and redirects.
  return url.href;
}

export async function registerUpload(input: {
  workspaceId: string;
  name: unknown;
  mimeType: unknown;
  data: Buffer;
  rights?: unknown;
  licenseNote?: unknown;
}): Promise<any> {
  const name = normalizeName(input.name);
  const mimeType = String(input.mimeType ?? '').toLowerCase();
  if (!ALLOWED_MIME.has(mimeType)) throw Object.assign(new Error('UNSUPPORTED_MIME'), { statusCode: 400 });
  const limit = mediaUploadLimitBytes();
  if (!Buffer.isBuffer(input.data) || input.data.length === 0 || input.data.length > limit) {
    throw Object.assign(new Error('INVALID_UPLOAD_SIZE'), { statusCode: 400 });
  }
  const sha256 = createHash('sha256').update(input.data).digest('hex');
  const status = rightsStatus(input.rights);
  if (status !== 'AUTHORIZED') throw Object.assign(new Error('MEDIA_NOT_AUTHORIZED'), { statusCode: 403 });

  const duplicate = await withWorkspaceTransaction(input.workspaceId, (tx: any) =>
    tx.mediaSource.findFirst({ where: { workspaceId: input.workspaceId, sha256 } }));
  if (duplicate) return duplicate;

  const path = workspaceMediaPath(input.workspaceId, name);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, input.data, { flag: 'wx' }).catch((error: any) => {
    if (error?.code === 'EEXIST') throw Object.assign(new Error('DUPLICATE_MEDIA_NAME'), { statusCode: 409 });
    throw error;
  });

  const rightsManifest = buildRightsManifest({ contentSha256: sha256, rightsStatus: status, origin: 'upload', licenseNote: input.licenseNote });
  try {
    return await withWorkspaceTransaction(input.workspaceId, (tx: any) => tx.mediaSource.create({
    data: {
      workspaceId: input.workspaceId,
      kind: 'UPLOAD',
      name,
      mimeType,
      sizeBytes: input.data.length,
      sha256,
      storagePath: path,
      rightsStatus: status,
      licenseNote: input.licenseNote ? String(input.licenseNote).slice(0, 2_000) : null,
      rightsManifest,
      status: 'READY',
    },
    }));
  } catch (error) {
    await unlink(path);
    throw error;
  }
}

export async function registerUrlSource(input: {
  workspaceId: string;
  name: unknown;
  sourceUrl: unknown;
  mimeType?: unknown;
  rights?: unknown;
  licenseNote?: unknown;
}): Promise<any> {
  const name = normalizeName(input.name);
  const sourceUrl = validateSourceUrl(input.sourceUrl);
  const status = rightsStatus(input.rights);
  if (status !== 'AUTHORIZED') throw Object.assign(new Error('MEDIA_NOT_AUTHORIZED'), { statusCode: 403 });
  const sha256 = createHash('sha256').update(sourceUrl).digest('hex');
  const duplicate = await withWorkspaceTransaction(input.workspaceId, (tx: any) =>
    tx.mediaSource.findFirst({ where: { workspaceId: input.workspaceId, sha256 } }));
  if (duplicate) return duplicate;
  const rightsManifest = buildRightsManifest({ contentSha256: sha256, rightsStatus: status, origin: 'url', licenseNote: input.licenseNote, sourceUrl });
  return withWorkspaceTransaction(input.workspaceId, (tx: any) => tx.mediaSource.create({
    data: {
      workspaceId: input.workspaceId,
      kind: 'URL',
      name,
      mimeType: String(input.mimeType ?? 'video/mp4').slice(0, 100),
      sizeBytes: 0,
      sha256,
      storagePath: '',
      sourceUrl,
      rightsStatus: status,
      licenseNote: input.licenseNote ? String(input.licenseNote).slice(0, 2_000) : null,
      rightsManifest,
      status: 'PENDING',
    },
  }));
}

/**
 * Rights are a stored fact about the source, never an operator assertion from
 * the UI. Unknown or missing sources fail closed with a bounded error.
 */
export async function mediaRightsStatus(workspaceId: string, rawName: unknown): Promise<string> {
  const name = String(rawName ?? '').split(/[\\/]/).pop() ?? '';
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(name)) return 'UNKNOWN';
  const row: any = await withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.mediaSource.findFirst({ where: { workspaceId, name }, select: { rightsStatus: true, sha256: true, rightsManifest: true } }));
  if (!row) return 'UNKNOWN';
  try {
    validateRightsManifest(row);
  } catch {
    return 'UNKNOWN';
  }
  return String(row.rightsStatus);
}

/**
 * Bind a generated derivative to the rights of its source. This is the only
 * way an output clip becomes AUTHORIZED: the source fact is copied, never the
 * caller's assertion. Unknown sources fail closed.
 */
export async function registerDerivedMedia(
  workspaceId: string,
  outputName: string,
  sourceName: string,
): Promise<any> {
  const source = await assertMediaRights(workspaceId, sourceName);
  const name = String(outputName ?? '').split(/[\\/]/).pop() ?? '';
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(name)) {
    throw Object.assign(new Error('INVALID_MEDIA_NAME'), { statusCode: 400 });
  }
  const storagePath = assertWorkspaceMediaPath(workspaceId, name);
  const st = await stat(storagePath).catch(() => null);
  if (!st || !st.isFile()) {
    throw Object.assign(new Error('MEDIA_NOT_FOUND'), { statusCode: 400, code: 'MEDIA_NOT_FOUND' });
  }
  const sha256 = await new Promise<string>((resolve, reject) => {
    const h = createHash('sha256');
    const stream = createReadStream(storagePath);
    stream.on('data', (chunk) => h.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(h.digest('hex')));
  });
  const rightsManifest = buildRightsManifest({
    contentSha256: sha256,
    rightsStatus: source.rightsStatus,
    origin: 'derived',
    licenseNote: `derived from authorized source ${source.name}`,
    inheritedFrom: { mediaSourceId: source.id, name: source.name, contentSha256: source.sha256 },
  });
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    const existing: any = await tx.mediaSource.findFirst({ where: { workspaceId, name } });
    const data = {
      workspaceId, name, kind: 'DERIVED', mimeType: 'video/mp4', sizeBytes: st.size,
      sha256, storagePath,
      sourceUrl: null, rightsStatus: source.rightsStatus,
      licenseNote: `derived from authorized source ${source.name}`.slice(0, 2_000),
      rightsManifest,
      status: 'READY',
    };
    if (existing) {
      if (existing.sha256 !== sha256) {
        // New content for same clip name invalidates stale pending release approvals.
        await tx.approval.updateMany({
          where: { workspaceId, entityType: 'media_clip', entityId: name, status: 'pending' },
          data: { status: 'rejected', decidedAt: new Date(), decidedBy: 'system:stale_artifact' },
        });
      }
      return tx.mediaSource.update({ where: { id: existing.id }, data });
    }
    return tx.mediaSource.create({ data });
  });
}

async function sha256File(path: string): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const h = createHash('sha256');
    const stream = createReadStream(path);
    stream.on('data', (chunk) => h.update(chunk));
    stream.on('error', reject);
    stream.on('end', () => resolve(h.digest('hex')));
  });
}

async function verifyActualContentIntegrity(workspaceId: string, source: any): Promise<void> {
  if (!source?.storagePath) {
    // URL/PENDING sources without verified local content must not pass security gates.
    throw rightsError('RIGHTS_CONTENT_NOT_VERIFIED', 403);
  }
  const storagePath = assertWorkspaceMediaPath(workspaceId, String(source.storagePath).split(/[\\/]/).pop() ?? source.name);
  const st = await stat(storagePath).catch(() => null);
  if (!st || !st.isFile()) throw rightsError('RIGHTS_CONTENT_MISSING', 403);
  const actualSha = await sha256File(storagePath);
  if (actualSha !== source.sha256 || actualSha !== source?.rightsManifest?.contentSha256) {
    throw rightsError('RIGHTS_CONTENT_SHA_MISMATCH', 403);
  }
}

async function verifyDerivedRightsChain(workspaceId: string, source: any, depth = 0): Promise<void> {
  const manifest = source?.rightsManifest as RightsManifest | undefined;
  const inh = manifest?.inheritedFrom;
  if (!inh) {
    // No provenance link: only allowed when manifest is not claiming derived origin.
    if (manifest?.origin === 'derived') throw rightsError('RIGHTS_MANIFEST_INVALID', 400);
    return;
  }
  if (depth > 5) throw rightsError('RIGHTS_CHAIN_TOO_DEEP', 403);
  if (!inh?.mediaSourceId || !inh?.name || !inh?.contentSha256) throw rightsError('RIGHTS_MANIFEST_INVALID', 400);
  const parent: any = await withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.mediaSource.findFirst({ where: { id: String(inh.mediaSourceId), workspaceId }, select: { id: true, name: true, rightsStatus: true, sha256: true, rightsManifest: true, storagePath: true, kind: true } }));
  if (!parent) throw rightsError('RIGHTS_PARENT_MISSING', 403);
  if (parent.name !== inh.name) throw rightsError('RIGHTS_PARENT_MISMATCH', 403);
  if (parent.sha256 !== inh.contentSha256) throw rightsError('RIGHTS_PARENT_VERSION_MISMATCH', 403);
  if (parent.rightsStatus !== 'AUTHORIZED') throw rightsError('RIGHTS_PARENT_REVOKED', 403);
  validateRightsManifest(parent);
  // Parent must also have verifiable content (or be a valid derived chain root with content).
  await verifyActualContentIntegrity(workspaceId, parent);
  await verifyDerivedRightsChain(workspaceId, parent, depth + 1);
}

export async function assertMediaRights(workspaceId: string, rawName: unknown): Promise<{ id: string; name: string; rightsStatus: string; sha256: string; rightsManifest: any; storagePath?: string | null; kind?: string }> {
  const name = String(rawName ?? '').split(/[\\/]/).pop() ?? '';
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(name)) {
    throw Object.assign(new Error('RIGHTS_NOT_VERIFIED'), { statusCode: 400 });
  }
  const source: any = await withWorkspaceTransaction(workspaceId, (tx: any) =>
    tx.mediaSource.findFirst({ where: { workspaceId, name }, select: { id: true, name: true, rightsStatus: true, sha256: true, rightsManifest: true, storagePath: true, kind: true } }));
  if (!source || source.rightsStatus !== 'AUTHORIZED') {
    throw Object.assign(new Error('RIGHTS_NOT_VERIFIED'), { statusCode: 403 });
  }
  // SHA-bound manifest is mandatory for rights evidence.
  validateRightsManifest(source);
  await verifyActualContentIntegrity(workspaceId, source);
  await verifyDerivedRightsChain(workspaceId, source);
  return source;
}

export async function listMediaSources(workspaceId: string, take = 100): Promise<any[]> {
  return withWorkspaceTransaction<any[]>(workspaceId, (tx: any) => tx.mediaSource.findMany({
    where: { workspaceId }, orderBy: { createdAt: 'desc' }, take: Math.min(500, Math.max(1, take)),
    select: {
      id: true, kind: true, name: true, mimeType: true, sizeBytes: true, sha256: true,
      sourceUrl: true, rightsStatus: true, licenseNote: true, rightsManifest: true, status: true,
      createdAt: true, updatedAt: true,
    },
  }));
}

export async function updateMediaRights(workspaceId: string, id: string, rights: unknown, licenseNote?: unknown): Promise<any | null> {
  const status = rightsStatus(rights);
  return withWorkspaceTransaction<any>(workspaceId, async (tx: any) => {
    const existing: any = await tx.mediaSource.findFirst({ where: { id, workspaceId } });
    if (!existing) return false;
    const note = licenseNote !== undefined ? String(licenseNote).slice(0, 2_000) : (existing.licenseNote ?? null);
    const prevManifest = (existing.rightsManifest ?? null) as RightsManifest | null;
    const rightsManifest = buildRightsManifest({
      contentSha256: existing.sha256,
      rightsStatus: status,
      origin: 'manual',
      licenseNote: note,
      sourceUrl: existing.sourceUrl ?? null,
      inheritedFrom: prevManifest?.inheritedFrom ?? null,
    });
    const result = await tx.mediaSource.updateMany({
      where: { id, workspaceId, sha256: existing.sha256 },
      data: { rightsStatus: status, licenseNote: note, rightsManifest },
    });
    return result?.count === 1;
  });
}

export async function probeMediaSource(workspaceId: string, id: string): Promise<any | null> {
  const row: any = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.mediaSource.findFirst({ where: { id, workspaceId } }));
  if (!row) return null;
  if (!row.storagePath) return { status: 'NO_LOCAL_FILE' };
  const metadata = await probeMedia(row.storagePath);
  await withWorkspaceTransaction(workspaceId, (tx: any) => tx.mediaSource.update({
    where: { id }, data: { ffprobeJson: metadata as any, status: 'READY' },
  }));
  return { status: 'OK', metadata };
}

export { workspaceMediaRoot };
