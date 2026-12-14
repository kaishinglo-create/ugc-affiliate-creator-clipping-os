import 'dotenv/config';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { assertMediaRights, registerDerivedMedia, registerUpload } from '../src/media-ingest.js';
import { assertClipReleased } from '../src/media-release.js';

const createdWorkspaces: string[] = [];
const tempDirs: string[] = [];
afterEach(async () => {
  if (createdWorkspaces.length) {
    const ids = createdWorkspaces.splice(0);
    await prisma.approval.deleteMany({ where: { workspaceId: { in: ids } } }).catch(() => {});
    await prisma.qualityReport.deleteMany({ where: { workspaceId: { in: ids } } }).catch(() => {});
    await prisma.mediaSource.deleteMany({ where: { workspaceId: { in: ids } } }).catch(() => {});
    await prisma.workspace.deleteMany({ where: { id: { in: ids } } }).catch(() => {});
  }
  while (tempDirs.length) await rm(tempDirs.pop()!, { recursive: true, force: true }).catch(() => {});
  await prisma.$disconnect();
});
async function workspace(name: string): Promise<string> {
  const id = `${name}-${randomUUID()}`;
  createdWorkspaces.push(id);
  await prisma.workspace.create({ data: { id, name, slug: id } });
  return id;
}
function sha(s: string) { return createHash('sha256').update(s).digest('hex'); }

describe('N.10 rights integrity hardening', () => {
  it('fails closed when file content is swapped after manifest creation', async () => {
    const ws = await workspace('swap');
    const root = await mkdtemp(join(tmpdir(), 'ugc-rights-')); tempDirs.push(root);
    const prev = process.env.UGC_MEDIA_TMP_DIR; process.env.UGC_MEDIA_TMP_DIR = root;
    try {
      await registerUpload({ workspaceId: ws, name: 'src.mp4', mimeType: 'video/mp4', data: Buffer.from('video-bytes'), rights: 'AUTHORIZED', licenseNote: 'owned' });
      const wsRoot = join(root, 'ugc-media', ws);
      await writeFile(join(wsRoot, 'src.mp4'), 'tampered-content');
      await expect(assertMediaRights(ws, 'src.mp4')).rejects.toMatchObject({ message: 'RIGHTS_CONTENT_SHA_MISMATCH' });
    } finally { if (prev === undefined) delete process.env.UGC_MEDIA_TMP_DIR; else process.env.UGC_MEDIA_TMP_DIR = prev; }
  });

  it('rejects URL/PENDING source without verified content and historical asset without manifest', async () => {
    const ws = await workspace('url');
    await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.create({ data: {
      workspaceId: ws, kind: 'URL', name: 'remote.mp4', mimeType: 'video/mp4', sizeBytes: 0,
      sha256: sha('https://example.com/v.mp4'), storagePath: '', sourceUrl: 'https://example.com/v.mp4',
      rightsStatus: 'AUTHORIZED', rightsManifest: { version: 1, contentSha256: sha('https://example.com/v.mp4'), rightsStatus: 'AUTHORIZED', origin: 'url', licenseNote: null, sourceUrl: 'https://example.com/v.mp4', inheritedFrom: null, updatedAt: new Date().toISOString() },
      status: 'PENDING',
    } }));
    await expect(assertMediaRights(ws, 'remote.mp4')).rejects.toMatchObject({ message: 'RIGHTS_CONTENT_NOT_VERIFIED' });

    await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.create({ data: {
      workspaceId: ws, kind: 'UPLOAD', name: 'legacy.mp4', mimeType: 'video/mp4', sizeBytes: 1,
      sha256: sha('x'), storagePath: 'legacy.mp4', rightsStatus: 'AUTHORIZED', rightsManifest: null as any, status: 'READY',
    } }));
    await expect(assertMediaRights(ws, 'legacy.mp4')).rejects.toMatchObject({ message: 'RIGHTS_MANIFEST_MISSING' });
  });

  it('rejects revoked parent, manipulated chain, and cross-workspace parent reference', async () => {
    const ws = await workspace('chain');
    const other = await workspace('chain-other');
    const root = await mkdtemp(join(tmpdir(), 'ugc-rights-')); tempDirs.push(root);
    const prev = process.env.UGC_MEDIA_TMP_DIR; process.env.UGC_MEDIA_TMP_DIR = root;
    try {
      const src: any = await registerUpload({ workspaceId: ws, name: 'src.mp4', mimeType: 'video/mp4', data: Buffer.from('video-bytes'), rights: 'AUTHORIZED', licenseNote: 'owned' });
      const wsRoot = join(root, 'ugc-media', ws); await mkdir(wsRoot, { recursive: true });
      await writeFile(join(wsRoot, 'clip.mp4'), 'clip-A');
      await registerDerivedMedia(ws, 'clip.mp4', 'src.mp4');

      // revoke parent
      await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.update({ where: { id: src.id }, data: { rightsStatus: 'RESTRICTED', rightsManifest: { ...(src.rightsManifest as any), rightsStatus: 'RESTRICTED' } } }));
      await expect(assertMediaRights(ws, 'clip.mp4')).rejects.toMatchObject({ message: 'RIGHTS_PARENT_REVOKED' });

      // restore parent, then manipulate chain
      await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.update({ where: { id: src.id }, data: { rightsStatus: 'AUTHORIZED', rightsManifest: src.rightsManifest as any } }));
      const clip: any = await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.findFirst({ where: { workspaceId: ws, name: 'clip.mp4' } }));
      await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.update({ where: { id: clip.id }, data: { rightsManifest: { ...(clip.rightsManifest as any), inheritedFrom: { mediaSourceId: src.id, name: 'wrong.mp4', contentSha256: src.sha256 } } } }));
      await expect(assertMediaRights(ws, 'clip.mp4')).rejects.toMatchObject({ message: 'RIGHTS_PARENT_MISMATCH' });

      // cross-workspace parent reference
      const foreign: any = await registerUpload({ workspaceId: other, name: 'foreign.mp4', mimeType: 'video/mp4', data: Buffer.from('video-bytes'), rights: 'AUTHORIZED', licenseNote: 'owned' });
      await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.update({ where: { id: clip.id }, data: { rightsManifest: { ...(clip.rightsManifest as any), inheritedFrom: { mediaSourceId: foreign.id, name: foreign.name, contentSha256: foreign.sha256 } } } }));
      await expect(assertMediaRights(ws, 'clip.mp4')).rejects.toMatchObject({ message: 'RIGHTS_PARENT_MISSING' });
    } finally { if (prev === undefined) delete process.env.UGC_MEDIA_TMP_DIR; else process.env.UGC_MEDIA_TMP_DIR = prev; }
  });

  it('manual re-authorization does not bypass derived provenance after parent revocation', async () => {
    const ws = await workspace('manual-bypass');
    const root = await mkdtemp(join(tmpdir(), 'ugc-rights-')); tempDirs.push(root);
    const prev = process.env.UGC_MEDIA_TMP_DIR; process.env.UGC_MEDIA_TMP_DIR = root;
    try {
      const src: any = await registerUpload({ workspaceId: ws, name: 'src.mp4', mimeType: 'video/mp4', data: Buffer.from('video-bytes'), rights: 'AUTHORIZED', licenseNote: 'owned' });
      const wsRoot = join(root, 'ugc-media', ws); await mkdir(wsRoot, { recursive: true });
      await writeFile(join(wsRoot, 'clip.mp4'), 'clip-A');
      const clip: any = await registerDerivedMedia(ws, 'clip.mp4', 'src.mp4');

      // Manual rights update keeps provenance but changes origin.
      const { updateMediaRights } = await import('../src/media-ingest.js');
      await updateMediaRights(ws, clip.id, 'AUTHORIZED', 'manual override');
      const manual: any = await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.findFirst({ where: { id: clip.id } }));
      expect(manual.rightsManifest?.origin).toBe('manual');
      expect(manual.rightsManifest?.inheritedFrom?.mediaSourceId).toBe(src.id);

      // Revoke parent => derived must still be blocked despite manual authorization.
      await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.update({ where: { id: src.id }, data: { rightsStatus: 'RESTRICTED', rightsManifest: { ...(src.rightsManifest as any), rightsStatus: 'RESTRICTED' } } }));
      await expect(assertMediaRights(ws, 'clip.mp4')).rejects.toMatchObject({ message: 'RIGHTS_PARENT_REVOKED' });
    } finally { if (prev === undefined) delete process.env.UGC_MEDIA_TMP_DIR; else process.env.UGC_MEDIA_TMP_DIR = prev; }
  });

  it('blocks release when rights invalid but allows fully valid path', async () => {
    const ws = await workspace('release');
    const root = await mkdtemp(join(tmpdir(), 'ugc-rights-')); tempDirs.push(root);
    const prev = process.env.UGC_MEDIA_TMP_DIR; process.env.UGC_MEDIA_TMP_DIR = root;
    try {
      const wsRoot = join(root, 'ugc-media', ws); await mkdir(wsRoot, { recursive: true });
      await writeFile(join(wsRoot, 'clip.mp4'), 'clip-bytes-123');
      const clipSha = sha('clip-bytes-123');
      const source: any = await registerUpload({ workspaceId: ws, name: 'src.mp4', mimeType: 'video/mp4', data: Buffer.from('video-bytes'), rights: 'AUTHORIZED', licenseNote: 'owned' });
      await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.create({ data: {
        workspaceId: ws, kind: 'DERIVED', name: 'clip.mp4', mimeType: 'video/mp4', sizeBytes: 14,
        sha256: clipSha, storagePath: join(wsRoot, 'clip.mp4'), rightsStatus: 'AUTHORIZED',
        rightsManifest: { version: 1, contentSha256: clipSha, rightsStatus: 'AUTHORIZED', origin: 'derived', licenseNote: 'derived from authorized source src.mp4', sourceUrl: null, inheritedFrom: { mediaSourceId: source.id, name: source.name, contentSha256: source.sha256 }, updatedAt: new Date().toISOString() },
        status: 'READY',
      } }));
      const checksum = `sha256:${clipSha}`;
      const approval: any = await withWorkspaceTransaction(ws, (tx) => tx.approval.create({ data: { workspaceId: ws, entityType: 'media_clip', entityId: 'clip.mp4', status: 'approved', contentChecksum: checksum } }));
      await withWorkspaceTransaction(ws, (tx) => tx.qualityReport.create({ data: { workspaceId: ws, clipPath: 'clip.mp4', checksum, passed: true, checksJson: [] as any } }));

      // valid path
      await expect(assertClipReleased({ workspaceId: ws, approvalId: approval.id, outputName: 'clip.mp4' })).resolves.toMatchObject({ id: approval.id });

      // rights revoked but quality+approval still present => blocked
      await withWorkspaceTransaction(ws, (tx) => tx.mediaSource.updateMany({ where: { workspaceId: ws, name: 'src.mp4' }, data: { rightsStatus: 'RESTRICTED', rightsManifest: { ...(source.rightsManifest as any), rightsStatus: 'RESTRICTED' } } }));
      await expect(assertMediaRights(ws, 'clip.mp4')).rejects.toMatchObject({ message: 'RIGHTS_PARENT_REVOKED' });
      await expect(assertClipReleased({ workspaceId: ws, approvalId: approval.id, outputName: 'clip.mp4' })).rejects.toMatchObject({ message: 'RIGHTS_PARENT_REVOKED' });
    } finally { if (prev === undefined) delete process.env.UGC_MEDIA_TMP_DIR; else process.env.UGC_MEDIA_TMP_DIR = prev; }
  });
});
