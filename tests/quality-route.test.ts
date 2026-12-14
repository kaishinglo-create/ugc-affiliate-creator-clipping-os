import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { chmod, mkdir, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { workspaceMediaRoot } from '../src/media-workspace.js';

const FFPROBE_DOUBLE = `#!/bin/sh
cat <<'JSON'
{"streams":[{"index":0,"codec_type":"video","codec_name":"h264","width":1280,"height":720,"duration":"12.5","bit_rate":"1000000"},{"index":1,"codec_type":"audio","codec_name":"aac","duration":"12.5"}],"format":{"format_name":"mp4","duration":"12.5","size":"1000000","bit_rate":"1100000"}}
JSON
`;

const workspaceIds: string[] = [];
let app: any;
let workspaceId: string;
let headers: Record<string, string>;

beforeAll(async () => {
  app = await buildServer();
  const suffix = randomUUID();
  const email = `quality-route-${suffix}@x.com`;
  const signup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: 'Quality route', workspaceSlug: `quality-route-${suffix}` },
  });
  expect(signup.statusCode).toBe(201);
  workspaceId = signup.json().workspace.id as string;
  workspaceIds.push(workspaceId);
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  expect(login.statusCode).toBe(200);
  headers = { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId };

  const root = workspaceMediaRoot(workspaceId);
  await mkdir(root, { recursive: true });
  await writeFile(path.join(root, 'clip-ok.mp4'), 'fake clip bytes');
  const ffprobe = path.join(root, 'ffprobe-double');
  await writeFile(ffprobe, FFPROBE_DOUBLE, { mode: 0o755 });
  await chmod(ffprobe, 0o755);
  vi.stubEnv('FFPROBE_BIN', ffprobe);

  const manifestSha = '837b05bb8eb87f023d320537c588220945fb61b0b43ed86bce7bea5d94b6671d';
  await withWorkspaceTransaction(workspaceId, (tx: any) => tx.mediaSource.create({
    data: {
      workspaceId, kind: 'UPLOAD', name: 'clip-ok.mp4', mimeType: 'video/mp4', sizeBytes: 15,
      sha256: manifestSha, storagePath: 'clip-ok.mp4', rightsStatus: 'AUTHORIZED', rightsManifest: { version: 1, contentSha256: manifestSha, rightsStatus: 'AUTHORIZED', origin: 'upload', licenseNote: null, sourceUrl: null, inheritedFrom: null, updatedAt: new Date().toISOString() }, status: 'READY',
    },
  }));
});

afterAll(async () => {
  vi.unstubAllEnvs();
  if (app) await app.close();
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
});

const evaluate = (clipPath: unknown) => app.inject({
  method: 'POST', url: '/api/quality/evaluate', headers, payload: { clipPath },
});

describe('POST /api/quality/evaluate path containment', () => {
  it('evaluates a real workspace clip against stored rights facts', async () => {
    const res = await evaluate('clip-ok.mp4');
    expect(res.statusCode).toBe(200);
    const evaluation = res.json();
    expect(evaluation.passed).toBe(true);
    expect(evaluation.checks.find((check: any) => check.key === 'checksum')).toMatchObject({ passed: true });
    expect(evaluation.checks.find((check: any) => check.key === 'rights')).toMatchObject({
      passed: true, detail: 'Rights status: AUTHORIZED.',
    });
    expect(evaluation.checks.find((check: any) => check.key === 'file_integrity').passed).toBe(true);

    const reports = await app.inject({ method: 'GET', url: '/api/quality/reports', headers });
    expect(reports.statusCode).toBe(200);
    expect(reports.json().reports.map((report: any) => report.clipPath)).toContain('clip-ok.mp4');
    expect(reports.body).not.toContain(workspaceMediaRoot(workspaceId));
    expect(reports.json().reports.find((report: any) => report.id === evaluation.reportId)?.checksum).toMatch(/^sha256:[a-f0-9]{64}$/);
  });

  it('rejects an absolute path outside the workspace media root', async () => {
    const res = await evaluate('/etc/passwd');
    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('INVALID_MEDIA_NAME');
    expect(res.body).not.toContain('/etc/passwd');
  });

  it('rejects relative traversal before any file is probed', async () => {
    const res = await evaluate('../escape.mp4');
    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('INVALID_MEDIA_NAME');
  });

  it('rejects a basename symlink that escapes the workspace media root', async () => {
    const root = workspaceMediaRoot(workspaceId);
    const outside = path.join(root, '..', `outside-${randomUUID()}.mp4`);
    await writeFile(outside, 'outside secret bytes');
    const link = path.join(root, 'escape-link.mp4');
    await symlink(outside, link);

    const byBasename = await evaluate('escape-link.mp4');
    expect(byBasename.statusCode).toBe(400);
    expect(byBasename.json().code).toBe('INVALID_MEDIA_NAME');

    const byAbsolute = await evaluate(link);
    expect(byAbsolute.statusCode).toBe(400);
    expect(byAbsolute.json().code).toBe('INVALID_MEDIA_NAME');
    expect(byAbsolute.body).not.toContain(outside);
  });

  it('rejects an empty clip path', async () => {
    const res = await evaluate('   ');
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('INVALID_INPUT');
  });
});
