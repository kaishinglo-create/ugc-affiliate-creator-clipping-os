import 'dotenv/config';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { registerDerivedMedia } from '../src/media-ingest.js';
import { assertClipReleased } from '../src/media-release.js';

const createdWorkspaces: string[] = [];
const tempDirs: string[] = [];

afterEach(async () => {
  if (createdWorkspaces.length) {
    const ids = createdWorkspaces.splice(0);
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

describe('registerDerivedMedia', () => {
  it('registers derived clip with real file hash/size and inherited rights', async () => {
    const ws = await workspace('clip');
    const root = await mkdtemp(join(tmpdir(), 'ugc-clip-'));
    tempDirs.push(root);
    // create fake workspace media root structure used by workspaceMediaPath
    const wsRoot = join(root, 'ugc-media', ws);
    await mkdir(wsRoot, { recursive: true });
    const prev = process.env.UGC_MEDIA_TMP_DIR;
    process.env.UGC_MEDIA_TMP_DIR = root;
    try {
      const sourcePath = join(wsRoot, 'source.mp4');
      const clipPath = join(wsRoot, 'clip-1.mp4');
      await writeFile(sourcePath, 'source-bytes');
      await writeFile(clipPath, 'clip-bytes-123');

      await withWorkspaceTransaction(ws, (tx) =>
        tx.mediaSource.create({
          data: {
            workspaceId: ws,
            kind: 'UPLOAD',
            name: 'source.mp4',
            mimeType: 'video/mp4',
            sizeBytes: 12,
            sha256: '7f28ba79acf8e757e8245300024fe24ba8f5459bb096cfa7b4af6acb8ff43163',
            storagePath: sourcePath,
            rightsStatus: 'AUTHORIZED',
            rightsManifest: { version: 1, contentSha256: '7f28ba79acf8e757e8245300024fe24ba8f5459bb096cfa7b4af6acb8ff43163', rightsStatus: 'AUTHORIZED', origin: 'upload', licenseNote: null, sourceUrl: null, inheritedFrom: null, updatedAt: new Date().toISOString() },
            status: 'READY',
          },
        }),
      );

      const expectedSha = createHash('sha256').update('clip-bytes-123').digest('hex');
      const row: any = await registerDerivedMedia(ws, 'clip-1.mp4', 'source.mp4');
      expect(row.kind).toBe('DERIVED');
      expect(row.rightsStatus).toBe('AUTHORIZED');
      expect(row.sizeBytes).toBe(14);
      expect(row.sha256).toBe(expectedSha);
      expect(row.storagePath).toBe(clipPath);
      expect(row.licenseNote).toContain('source.mp4');
    } finally {
      if (prev === undefined) delete process.env.UGC_MEDIA_TMP_DIR;
      else process.env.UGC_MEDIA_TMP_DIR = prev;
    }
  });

  it('fails closed when derived output file is missing', async () => {
    const ws = await workspace('clip-missing');
    const root = await mkdtemp(join(tmpdir(), 'ugc-clip-'));
    tempDirs.push(root);
    const wsRoot = join(root, 'ugc-media', ws);
    await mkdir(wsRoot, { recursive: true });
    const prev = process.env.UGC_MEDIA_TMP_DIR;
    process.env.UGC_MEDIA_TMP_DIR = root;
    try {
      const sourcePath = join(wsRoot, 'source.mp4');
      await writeFile(sourcePath, 'source-bytes');
      await withWorkspaceTransaction(ws, (tx) =>
        tx.mediaSource.create({
          data: {
            workspaceId: ws,
            kind: 'UPLOAD',
            name: 'source.mp4',
            mimeType: 'video/mp4',
            sizeBytes: 12,
            sha256: '7f28ba79acf8e757e8245300024fe24ba8f5459bb096cfa7b4af6acb8ff43163',
            storagePath: sourcePath,
            rightsStatus: 'AUTHORIZED',
            rightsManifest: { version: 1, contentSha256: '7f28ba79acf8e757e8245300024fe24ba8f5459bb096cfa7b4af6acb8ff43163', rightsStatus: 'AUTHORIZED', origin: 'upload', licenseNote: null, sourceUrl: null, inheritedFrom: null, updatedAt: new Date().toISOString() },
            status: 'READY',
          },
        }),
      );

      await expect(registerDerivedMedia(ws, 'missing.mp4', 'source.mp4')).rejects.toMatchObject({ code: 'MEDIA_NOT_FOUND' });
    } finally {
      if (prev === undefined) delete process.env.UGC_MEDIA_TMP_DIR;
      else process.env.UGC_MEDIA_TMP_DIR = prev;
    }
  });

  it('rejects symlinked derived output that escapes workspace root', async () => {
    const ws = await workspace('clip-symlink');
    const root = await mkdtemp(join(tmpdir(), 'ugc-clip-'));
    tempDirs.push(root);
    const wsRoot = join(root, 'ugc-media', ws);
    await mkdir(wsRoot, { recursive: true });
    const prev = process.env.UGC_MEDIA_TMP_DIR;
    process.env.UGC_MEDIA_TMP_DIR = root;
    try {
      const sourcePath = join(wsRoot, 'source.mp4');
      const outside = join(root, 'outside.mp4');
      const linkPath = join(wsRoot, 'clip-link.mp4');
      await writeFile(sourcePath, 'source-bytes');
      await writeFile(outside, 'outside-secret');
      await symlink(outside, linkPath);

      await withWorkspaceTransaction(ws, (tx) =>
        tx.mediaSource.create({
          data: {
            workspaceId: ws,
            kind: 'UPLOAD',
            name: 'source.mp4',
            mimeType: 'video/mp4',
            sizeBytes: 12,
            sha256: '7f28ba79acf8e757e8245300024fe24ba8f5459bb096cfa7b4af6acb8ff43163',
            storagePath: sourcePath,
            rightsStatus: 'AUTHORIZED',
            rightsManifest: { version: 1, contentSha256: '7f28ba79acf8e757e8245300024fe24ba8f5459bb096cfa7b4af6acb8ff43163', rightsStatus: 'AUTHORIZED', origin: 'upload', licenseNote: null, sourceUrl: null, inheritedFrom: null, updatedAt: new Date().toISOString() },
            status: 'READY',
          },
        }),
      );

      await expect(registerDerivedMedia(ws, 'clip-link.mp4', 'source.mp4')).rejects.toMatchObject({ message: 'INVALID_MEDIA_NAME', statusCode: 400 });
      const rows = await withWorkspaceTransaction<any[]>(ws, (tx) => tx.mediaSource.findMany({ where: { workspaceId: ws } }));
      expect(rows.map((r: any) => r.name).sort()).toEqual(['source.mp4']);
    } finally {
      if (prev === undefined) delete process.env.UGC_MEDIA_TMP_DIR;
      else process.env.UGC_MEDIA_TMP_DIR = prev;
    }
  });

  it('binds approval to immutable content checksum (old approval invalid after content replacement)', async () => {
    const ws = await workspace('clip-bind');
    const root = await mkdtemp(join(tmpdir(), 'ugc-clip-'));
    tempDirs.push(root);
    const wsRoot = join(root, 'ugc-media', ws);
    await mkdir(wsRoot, { recursive: true });
    const prev = process.env.UGC_MEDIA_TMP_DIR;
    process.env.UGC_MEDIA_TMP_DIR = root;
    try {
      const clipPath = join(wsRoot, 'clip-1.mp4');
      // Asset A
      await writeFile(clipPath, 'asset-A-content');
      const checksumA = `sha256:${createHash('sha256').update('asset-A-content').digest('hex')}`;
      const shaA = createHash('sha256').update('asset-A-content').digest('hex');
      await withWorkspaceTransaction(ws, (tx) => tx.qualityReport.create({
        data: { workspaceId: ws, clipPath: 'clip-1.mp4', checksum: checksumA, passed: true, checksJson: [] as any },
      }));
      const approvalA: any = await withWorkspaceTransaction(ws, (tx) => tx.approval.create({
        data: { workspaceId: ws, entityType: 'media_clip', entityId: 'clip-1.mp4', status: 'approved', contentChecksum: checksumA },
      }));

      // Replace with Asset B (same name)
      await writeFile(clipPath, 'asset-B-content-different');
      const checksumB = `sha256:${createHash('sha256').update('asset-B-content-different').digest('hex')}`;
      const shaB = createHash('sha256').update('asset-B-content-different').digest('hex');
      await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.create({ data: {
        workspaceId: ws, kind: 'DERIVED', name: 'clip-1.mp4', mimeType: 'video/mp4', sizeBytes: Buffer.byteLength('asset-B-content-different'),
        sha256: shaB, storagePath: clipPath, rightsStatus: 'AUTHORIZED',
        rightsManifest: { version: 1, contentSha256: shaB, rightsStatus: 'AUTHORIZED', origin: 'upload', licenseNote: 'test', sourceUrl: null, inheritedFrom: null, updatedAt: new Date().toISOString() },
        status: 'READY',
      } }));
      await withWorkspaceTransaction(ws, (tx) => tx.qualityReport.create({
        data: { workspaceId: ws, clipPath: 'clip-1.mp4', checksum: checksumB, passed: true, checksJson: [] as any },
      }));

      // Old approval for A must still be rejected (stale approval checksum).
      await expect(assertClipReleased({ workspaceId: ws, approvalId: approvalA.id, outputName: 'clip-1.mp4' }))
        .rejects.toMatchObject({ message: 'APPROVAL_CONTENT_MISMATCH' });

      // Rights invalid/missing manifest => blocked (separate regression from stale checksum)
      await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.updateMany({ where: { workspaceId: ws, name: 'clip-1.mp4' }, data: { rightsManifest: null as any } }));
      const approvalB2: any = await withWorkspaceTransaction(ws, (tx) => tx.approval.create({
        data: { workspaceId: ws, entityType: 'media_clip', entityId: 'clip-1.mp4', status: 'approved', contentChecksum: checksumB },
      }));
      await expect(assertClipReleased({ workspaceId: ws, approvalId: approvalB2.id, outputName: 'clip-1.mp4' }))
        .rejects.toMatchObject({ message: 'RIGHTS_MANIFEST_MISSING' });
      // restore valid rights for next assertions
      await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.updateMany({ where: { workspaceId: ws, name: 'clip-1.mp4' }, data: { rightsManifest: { version: 1, contentSha256: shaB, rightsStatus: 'AUTHORIZED', origin: 'upload', licenseNote: 'test', sourceUrl: null, inheritedFrom: null, updatedAt: new Date().toISOString() } as any } }));

      // New valid approval for B must work.
      const approvalB: any = await withWorkspaceTransaction(ws, (tx) => tx.approval.create({
        data: { workspaceId: ws, entityType: 'media_clip', entityId: 'clip-1.mp4', status: 'approved', contentChecksum: checksumB },
      }));
      await expect(assertClipReleased({ workspaceId: ws, approvalId: approvalB.id, outputName: 'clip-1.mp4' }))
        .resolves.toMatchObject({ id: approvalB.id, status: 'approved', entityId: 'clip-1.mp4' });

      // Historical approval without binding fails closed.
      const legacy: any = await withWorkspaceTransaction(ws, (tx) => tx.approval.create({
        data: { workspaceId: ws, entityType: 'media_clip', entityId: 'clip-1.mp4', status: 'approved', contentChecksum: null },
      }));
      await expect(assertClipReleased({ workspaceId: ws, approvalId: legacy.id, outputName: 'clip-1.mp4' }))
        .rejects.toMatchObject({ message: 'APPROVAL_EVIDENCE_BINDING_MISSING' });
    } finally {
      if (prev === undefined) delete process.env.UGC_MEDIA_TMP_DIR;
      else process.env.UGC_MEDIA_TMP_DIR = prev;
    }
  });
});
