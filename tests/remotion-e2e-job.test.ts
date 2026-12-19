import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';

/**
 * REMOTION_RENDER API-level E2E (queue portion, no actual browser render):
 * UI-equivalent request -> API -> validated payload -> durable Job -> status route.
 * STOP is isolated via UGC_STOP_FILE pointing to a missing fixture path.
 */
describe('remotion render API E2E (small job, no render)', () => {
  let app: any;
  let cookie = '';
  let workspaceId = '';
  const key = `rem-e2e-${randomUUID()}`;

  beforeAll(async () => {
    const stopFixture = `/tmp/opencode/ugc-stop-clear-${randomUUID()}`;
    rmSync(stopFixture, { force: true });
    process.env.UGC_STOP_FILE = stopFixture;
    app = await buildServer();
    const id = randomUUID().slice(0, 12);
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/signup',
      payload: { email: `reme2e-${id}@example.test`, password: `Rem-${id}-pw`, name: 'Rem E2E', workspaceName: 'Rem E2E', workspaceSlug: `reme2e-${id}` },
    });
    expect(res.statusCode).toBe(201);
    cookie = String(res.headers['set-cookie'] || '').split(';')[0];
    workspaceId = res.json().workspace.id;
  });

  afterAll(async () => {
    if (workspaceId) await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.deleteMany({ where: { workspaceId } })).catch(() => undefined);
    if (app) await app.close();
    await prisma.$disconnect();
  });

  const headers = () => ({ cookie, 'x-workspace-id': workspaceId, 'content-type': 'application/json' });

  it('enqueues an idempotent REMOTION_RENDER job and exposes it via status route', async () => {
    const payload = {
      compositionId: 'CtaVideo',
      outputName: 'e2e-cta',
      profile: 'PREVIEW',
      inputProps: { headline: 'E2E' },
      idempotencyKey: key,
    };
    const first = await app.inject({ method: 'POST', url: '/api/remotion/render', headers: headers(), payload });
    if (first.statusCode !== 202) console.log('REMOTION_ENQUEUE_ERROR', first.statusCode, first.body.slice(0, 800));
    expect(first.statusCode).toBe(202);
    const jobId = String(first.json()?.job?.id || '');
    expect(jobId).toBeTruthy();

    const duplicate = await app.inject({ method: 'POST', url: '/api/remotion/render', headers: headers(), payload });
    expect(duplicate.statusCode).toBe(202);
    expect(String(duplicate.json()?.job?.id || '')).toBe(jobId);

    const status = await app.inject({ method: 'GET', url: `/api/remotion/render/${jobId}`, headers: headers() });
    expect(status.statusCode).toBe(200);
    expect(status.json()?.job?.type).toBe('REMOTION_RENDER');
  });

  it('rejects unsafe composition names before enqueue', async () => {
    const bad = await app.inject({
      method: 'POST',
      url: '/api/remotion/render',
      headers: headers(),
      payload: { compositionId: '../../etc/passwd', outputName: 'x', idempotencyKey: `${key}-bad` },
    });
    expect(bad.statusCode).toBeGreaterThanOrEqual(400);
  });

  it('blocks enqueue when STOP is active (isolated fixture)', async () => {
    const fixture = `/tmp/opencode/ugc-stop-active-${randomUUID()}`;
    const { writeFileSync, rmSync: rm } = await import('node:fs');
    writeFileSync(fixture, 'isolated test STOP');
    process.env.UGC_STOP_FILE = fixture;
    try {
      const blocked = await app.inject({
        method: 'POST',
        url: '/api/remotion/render',
        headers: headers(),
        payload: { compositionId: 'CtaVideo', outputName: 'e2e-stop', idempotencyKey: `${key}-stop` },
      });
      expect(blocked.statusCode).toBe(409);
      expect(JSON.stringify(blocked.json())).toMatch(/STOP_ACTIVE/);
    } finally {
      rm(fixture, { force: true });
    }
  });
});
