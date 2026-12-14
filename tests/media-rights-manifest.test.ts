import 'dotenv/config';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { assertMediaRights, registerDerivedMedia, registerUpload, updateMediaRights } from '../src/media-ingest.js';

const createdWorkspaces: string[] = [];
const tempDirs: string[] = [];

afterEach(async () => {
  if (createdWorkspaces.length) {
    const ids = createdWorkspaces.splice(0);
    await prisma.approval.deleteMany({ where: { workspaceId: { in: ids } } }).catch(() => {});
    await prisma.mediaSource.deleteMany({ where: { workspaceId: { in: ids } } }).catch(() => {});
    await prisma.workspace.deleteMany({ where: { id: { in: ids } } }).catch(() => {});
  }
  while (tempDirs.length) {
    const dir = tempDirs.pop()!;
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
  await prisma.$disconnect();
});

async function workspace(name: string): Promise<string> {
  const id = `${name}-${randomUUID()}`;
  createdWorkspaces.push(id);
  await prisma.workspace.create({ data: { id, name, slug: id } });
  return id;
}

describe('media rights manifest (SHA-bound)', () => {
  it('stores SHA-bound manifest for upload and rejects missing/mismatched manifest', async () => {
    const ws = await workspace('rights');
    const root = await mkdtemp(join(tmpdir(), 'ugc-rights-'));
    tempDirs.push(root);
    const prev = process.env.UGC_MEDIA_TMP_DIR;
    process.env.UGC_MEDIA_TMP_DIR = root;
    try {
      const data = Buffer.from('video-bytes');
      const sha = createHash('sha256').update(data).digest('hex');
      const row: any = await registerUpload({ workspaceId: ws, name: 'src.mp4', mimeType: 'video/mp4', data, rights: 'AUTHORIZED', licenseNote: 'owned' });
      expect(row.sha256).toBe(sha);
      expect(row.rightsManifest?.contentSha256).toBe(sha);
      expect(row.rightsManifest?.rightsStatus).toBe('AUTHORIZED');
      expect(row.rightsManifest?.origin).toBe('upload');
      expect(row.rightsManifest?.licenseNote).toBe('owned');

      await expect(assertMediaRights(ws, 'src.mp4')).resolves.toMatchObject({ name: 'src.mp4', rightsStatus: 'AUTHORIZED', sha256: sha });

      // missing manifest => fail closed
      await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.update({ where: { id: row.id }, data: { rightsManifest: null as any } }));
      await expect(assertMediaRights(ws, 'src.mp4')).rejects.toMatchObject({ message: 'RIGHTS_MANIFEST_MISSING' });

      // mismatched manifest sha => fail closed
      await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.update({ where: { id: row.id }, data: { rightsManifest: { version: 1, contentSha256: '0'.repeat(64), rightsStatus: 'AUTHORIZED', origin: 'upload', licenseNote: null, sourceUrl: null, inheritedFrom: null, updatedAt: new Date().toISOString() } as any } }));
      await expect(assertMediaRights(ws, 'src.mp4')).rejects.toMatchObject({ message: 'RIGHTS_MANIFEST_SHA_MISMATCH' });
    } finally {
      if (prev === undefined) delete process.env.UGC_MEDIA_TMP_DIR;
      else process.env.UGC_MEDIA_TMP_DIR = prev;
    }
  });

  it('inherits rights manifest for derived assets and invalidates stale pending approvals on content change', async () => {
    const ws = await workspace('rights-derived');
    const root = await mkdtemp(join(tmpdir(), 'ugc-rights-'));
    tempDirs.push(root);
    const prev = process.env.UGC_MEDIA_TMP_DIR;
    process.env.UGC_MEDIA_TMP_DIR = root;
    try {
      const src: any = await registerUpload({ workspaceId: ws, name: 'src.mp4', mimeType: 'video/mp4', data: Buffer.from('video-bytes'), rights: 'AUTHORIZED', licenseNote: 'owned' });
      const wsRoot = join(root, 'ugc-media', ws);
      await mkdir(wsRoot, { recursive: true });
      const clipPath = join(wsRoot, 'clip.mp4');
      await writeFile(clipPath, 'clip-A');
      const clipA: any = await registerDerivedMedia(ws, 'clip.mp4', 'src.mp4');
      expect(clipA.rightsManifest?.origin).toBe('derived');
      expect(clipA.rightsManifest?.contentSha256).toBe(clipA.sha256);
      expect(clipA.rightsManifest?.inheritedFrom?.mediaSourceId).toBe(src.id);
      expect(clipA.rightsManifest?.inheritedFrom?.contentSha256).toBe(src.sha256);

      // create pending approval then change content => approval invalidated
      await withWorkspaceTransaction(ws, (tx) => tx.approval.create({ data: { workspaceId: ws, entityType: 'media_clip', entityId: 'clip.mp4', status: 'pending', contentChecksum: `sha256:${clipA.sha256}` } }));
      await writeFile(clipPath, 'clip-B-different');
      const clipB: any = await registerDerivedMedia(ws, 'clip.mp4', 'src.mp4');
      expect(clipB.sha256).not.toBe(clipA.sha256);
      expect(clipB.rightsManifest?.contentSha256).toBe(clipB.sha256);
      const approvals = await withWorkspaceTransaction<any[]>(ws, (tx) => tx.approval.findMany({ where: { workspaceId: ws, entityType: 'media_clip', entityId: 'clip.mp4' } }));
      expect(approvals.every((a: any) => a.status === 'rejected')).toBe(true);
    } finally {
      if (prev === undefined) delete process.env.UGC_MEDIA_TMP_DIR;
      else process.env.UGC_MEDIA_TMP_DIR = prev;
    }
  });

  it('updates rights manifest bound to current sha256 and keeps evidence', async () => {
    const ws = await workspace('rights-update');
    const root = await mkdtemp(join(tmpdir(), 'ugc-rights-'));
    tempDirs.push(root);
    const prev = process.env.UGC_MEDIA_TMP_DIR;
    process.env.UGC_MEDIA_TMP_DIR = root;
    try {
      const row: any = await registerUpload({ workspaceId: ws, name: 'src.mp4', mimeType: 'video/mp4', data: Buffer.from('video-bytes'), rights: 'AUTHORIZED', licenseNote: 'owned' });
      const ok = await updateMediaRights(ws, row.id, 'RESTRICTED', 'license expired');
      expect(ok).toBe(true);
      const updated: any = await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.findFirst({ where: { id: row.id } }));
      expect(updated.rightsStatus).toBe('RESTRICTED');
      expect(updated.rightsManifest?.contentSha256).toBe(updated.sha256);
      expect(updated.rightsManifest?.rightsStatus).toBe('RESTRICTED');
      expect(updated.rightsManifest?.origin).toBe('manual');
      expect(updated.rightsManifest?.licenseNote).toBe('license expired');
      await expect(assertMediaRights(ws, 'src.mp4')).rejects.toMatchObject({ message: 'RIGHTS_NOT_VERIFIED' });
    } finally {
      if (prev === undefined) delete process.env.UGC_MEDIA_TMP_DIR;
      else process.env.UGC_MEDIA_TMP_DIR = prev;
    }
  });
});
