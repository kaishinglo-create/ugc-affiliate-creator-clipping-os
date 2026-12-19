import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

const workspaceIds: string[] = [];
let app: any;
let cookie = '';
let workspaceId = '';

async function signup() {
  const email = `media-stop-${randomUUID()}@example.com`;
  const password = 'Password123!';
  const slug = `media-stop-${randomUUID().slice(0,8)}`;
  const res = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password, workspaceName: 'Media Stop', workspaceSlug: slug } });
  expect(res.statusCode, res.payload).toBe(201);
  cookie = String(res.headers['set-cookie'] || '').split(';')[0];
  const body = res.json();
  workspaceId = body.workspace.id;
  workspaceIds.push(workspaceId);
}

describe('media route STOP guards', () => {
  beforeAll(async () => {
    process.env.SESSION_JWT_SECRET = process.env.SESSION_JWT_SECRET || 'test-secret-32-chars-minimum____';
    const stopFile = `/tmp/opencode/media-route-stop-${process.pid}-${randomUUID()}`;
    process.env.UGC_STOP_FILE = stopFile;
    app = await buildServer();
    // signup before STOP to avoid unrelated auth side effects
    await signup();
    await (await import('node:fs/promises')).writeFile(stopFile, '');
  });
  afterAll(async () => {
    if (app) await app.close();
    await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
    await prisma.$disconnect();
    try { await (await import('node:fs/promises')).unlink(process.env.UGC_STOP_FILE!); } catch {}
    delete process.env.UGC_STOP_FILE;
  });

  const post = (url: string, payload: any = {}) => app.inject({ method:'POST', url, headers:{ cookie, 'x-workspace-id': workspaceId, 'content-type':'application/json' }, payload });

  it('blocks side-effecting media routes with 409 STOP_ACTIVE', async () => {
    const cases = [
      ['/api/media/sources/some-id/download', {}],
      ['/api/media/thumbnail', { sourceName:'a.mp4', outputName:'t.png' }],
      ['/api/media/subtitles/vtt', { srtName:'a.srt', vttName:'a.vtt' }],
      ['/api/media/clip-candidates/auto', { sourceName:'a.mp4', highlights:[] }],
      ['/api/media/releases/some/export', { inputName:'a.mp4', outputName:'b.mp4', duration:1 }],
      ['/api/phase-g/pipeline', { sourceName:'a.mp4', outputPrefix:'x', profile:'9:16', rightsStatus:'AUTHORIZED', highlights:[] }],
      ['/api/media/jobs', { sourceName:'a.mp4', clips:[{name:'c.mp4', start:0, duration:1}] }],
    ];
    for (const [url, payload] of cases as any[]) {
      const res = await post(url, payload);
      expect(res.statusCode, url).toBe(409);
      const body = res.json();
      expect(JSON.stringify(body)).toMatch(/STOP_ACTIVE/);
    }
  });
});
