import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { prisma } from '../lib/db.js';

// Must be set BEFORE the first import of src/index.ts (agnes service is
// constructed from env at module load). Closed loopback port: no traffic.
vi.stubEnv('AGNES_BASE_URL', 'http://127.0.0.1:9');
const { buildServer } = await import('../src/index.js');

// STOP/schema rejections must happen before any upstream call, so no network traffic occurs.

const workspaceIds: string[] = [];
let app: any;
const stopDir = mkdtempSync(join(tmpdir(), 's04-agnes-stop-'));
const stopFile = join(stopDir, 'STOP');
const clearFile = join(stopDir, 'CLEAR');

afterAll(async () => {
  vi.unstubAllEnvs();
  if (app) await app.close();
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
  rmSync(stopDir, { recursive: true, force: true });
});

async function signup(label: string) {
  const suffix = randomUUID();
  const email = `${label}-${suffix}@x.com`;
  const res = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: label, workspaceSlug: `${label}-${suffix}` },
  });
  expect(res.statusCode).toBe(201);
  const body = res.json();
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  return { workspaceId: body.workspace.id as string, userId: body.user?.id ?? body.workspace?.ownerId, cookie: login.headers['set-cookie'] };
}

describe('S04-03 Agnes task creation governance', () => {
  it('unauthenticated -> rejected; STOP active -> 409 before upstream; invalid schema -> 400; MEMBER -> 403', async () => {
    app = await buildServer();
    const owner = await signup('agnes-owner');
    workspaceIds.push(owner.workspaceId);
    const ownerHeaders = { cookie: owner.cookie, 'x-workspace-id': owner.workspaceId };

    const unauth = await app.inject({ method: 'POST', url: '/api/studio/agnes/tasks', payload: { kind: 'simple' } });
    expect([401, 403]).toContain(unauth.statusCode);

    writeFileSync(stopFile, 'stop');
    vi.stubEnv('UGC_STOP_FILE', stopFile);
    const stopped = await app.inject({ method: 'POST', url: '/api/studio/agnes/tasks', headers: ownerHeaders, payload: { kind: 'simple', prompt: 'x' } });
    expect(stopped.statusCode).toBe(409);

    vi.stubEnv('UGC_STOP_FILE', clearFile);
    const invalid = await app.inject({ method: 'POST', url: '/api/studio/agnes/tasks', headers: ownerHeaders, payload: { kind: 'not-a-kind' } });
    expect(invalid.statusCode).toBe(400);

    // Plain MEMBER of the same workspace must not create external tasks.
    const memberUser = await signup('agnes-member');
    await prisma.membership.create({
      data: { userId: memberUser.userId, workspaceId: owner.workspaceId, role: 'MEMBER' } as any,
    });
    const asMember = await app.inject({
      method: 'POST', url: '/api/studio/agnes/tasks',
      headers: { cookie: memberUser.cookie, 'x-workspace-id': owner.workspaceId },
      payload: { kind: 'simple', prompt: 'x' },
    });
    expect(asMember.statusCode).toBe(403);
  });
});
