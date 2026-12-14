import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { registerDerivedMedia } from '../src/media-ingest.js';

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
            sha256: 'src-sha',
            storagePath: sourcePath,
            rightsStatus: 'AUTHORIZED',
            status: 'READY',
          },
        }),
      );

      const row: any = await registerDerivedMedia(ws, 'clip-1.mp4', 'source.mp4');
      expect(row.kind).toBe('DERIVED');
      expect(row.rightsStatus).toBe('AUTHORIZED');
      expect(row.sizeBytes).toBe(14);
      expect(row.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(row.sha256).not.toBe('src-sha');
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
            sha256: 'src-sha',
            storagePath: sourcePath,
            rightsStatus: 'AUTHORIZED',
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
});
