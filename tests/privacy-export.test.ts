import 'dotenv/config';
import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { encryptCredential, resetMasterKeyCache } from '../src/api-integration-center/crypto.js';

let app: any;
const workspaceIds: string[] = [];

beforeAll(async () => {
  vi.stubEnv('API_INTEGRATIONS_MASTER_KEY', randomBytes(32).toString('base64'));
  vi.stubEnv('PHASE_K_RECOVERY_STOP_FILE', `/tmp/opencode/privacy-export-no-stop-${process.pid}`);
  resetMasterKeyCache();
  app = await buildServer();
});

afterAll(async () => {
  if (app) await app.close();
  if (workspaceIds.length) {
    await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  }
  vi.unstubAllEnvs();
  resetMasterKeyCache();
  await prisma.$disconnect();
});

async function signup(prefix: string) {
  const suffix = randomUUID();
  const email = `${prefix}-${suffix}@x.com`;
  const slug = `${prefix}-${suffix}`;
  const res = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: prefix, workspaceSlug: slug },
  });
  expect(res.statusCode).toBe(201);
  const workspaceId = res.json().workspace.id as string;
  workspaceIds.push(workspaceId);
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  expect(login.statusCode).toBe(200);
  return { workspaceId, email, headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId } };
}

describe('privacy data export', () => {
  it('exports every workspace-scoped model for the owner without credential columns', async () => {
    const owner = await signup('export-owner');
    const secretValue = 'super-secret-provider-token-' + randomUUID();

    await withWorkspaceTransaction(owner.workspaceId, async (tx: any) => {
      await tx.item.create({ data: { workspaceId: owner.workspaceId, title: 'Export me' } });
      await tx.apiCredential.create({
        data: {
          workspaceId: owner.workspaceId,
          providerKey: 'export_test_provider',
          kind: 'OAUTH',
          ...encryptCredential({ token: secretValue }, owner.workspaceId, 'export_test_provider'),
        },
      });
    });

    const res = await app.inject({ method: 'GET', url: '/api/privacy/export', headers: owner.headers });
    expect(res.statusCode).toBe(200);
    const body = res.json();

    expect(body.legalComplianceClaimed).toBe(false);
    expect(body.workspaceId).toBe(owner.workspaceId);
    expect(body.account?.email).toBe(owner.email);
    expect(body.models).toBeGreaterThanOrEqual(59);
    expect(body.counts.Item).toBeGreaterThanOrEqual(1);

    // Credential material must never be present in any form.
    const raw = JSON.stringify(body);
    expect(raw).not.toContain('passwordHash');
    expect(raw).not.toContain('tokenHash');
    expect(raw).not.toContain(secretValue);
    expect(body.data.ApiCredential[0].ciphertext).toBeUndefined();
    expect(body.data.ApiCredential[0].iv).toBeDefined();

    // Profile export excludes the password hash by construction.
    expect(body.account.passwordHash).toBeUndefined();
  });

  it('records an audit event for the export', async () => {
    const owner = await signup('export-audit');
    const res = await app.inject({ method: 'GET', url: '/api/privacy/export', headers: owner.headers });
    expect(res.statusCode).toBe(200);

    const events = await prisma.auditEvent.findMany({
      where: { workspaceId: owner.workspaceId, type: 'data_export_created' },
      orderBy: { createdAt: 'desc' }, take: 5,
    });
    expect(events.length).toBeGreaterThanOrEqual(1);
    expect(events[0].data).toMatchObject({ models: expect.any(Number), rows: expect.any(Number) });
    expect(events[0].userId).not.toBeNull();
  });

  it('isolates exports between workspaces', async () => {
    const a = await signup('export-iso-a');
    const b = await signup('export-iso-b');
    const marker = 'iso-marker-' + randomUUID();

    await withWorkspaceTransaction(a.workspaceId, (tx: any) =>
      tx.item.create({ data: { workspaceId: a.workspaceId, title: marker } }));
    await withWorkspaceTransaction(b.workspaceId, (tx: any) =>
      tx.item.create({ data: { workspaceId: b.workspaceId, title: marker + '-other' } }));

    const resA = await app.inject({ method: 'GET', url: '/api/privacy/export', headers: a.headers });
    const resB = await app.inject({ method: 'GET', url: '/api/privacy/export', headers: b.headers });
    expect(resA.statusCode).toBe(200);
    expect(resB.statusCode).toBe(200);

    const titlesA = resA.json().data.Item.map((row: any) => row.title);
    const titlesB = resB.json().data.Item.map((row: any) => row.title);
    expect(titlesA).toContain(marker);
    expect(titlesA).not.toContain(marker + '-other');
    expect(titlesB).toContain(marker + '-other');
    expect(titlesB).not.toContain(marker);
  });

  it('is owner-only', async () => {
    const owner = await signup('export-role-owner');
    const suffix = randomUUID();
    const email = `export-member-${suffix}@x.com`;
    const signupRes = await app.inject({
      method: 'POST', url: '/api/auth/signup',
      payload: { email, password: 'password1234', workspaceName: 'member', workspaceSlug: `export-member-${suffix}` },
    });
    expect(signupRes.statusCode).toBe(201);
    const memberWorkspaceId = signupRes.json().workspace.id as string;
    workspaceIds.push(memberWorkspaceId);

    await prisma.membership.create({
      data: { userId: signupRes.json().user.id, workspaceId: owner.workspaceId, role: 'ADMIN' },
    });

    const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
    expect(login.statusCode).toBe(200);
    const headers = { cookie: login.headers['set-cookie'], 'x-workspace-id': owner.workspaceId };

    const adminRes = await app.inject({ method: 'GET', url: '/api/privacy/export', headers });
    expect(adminRes.statusCode).toBe(403);
    expect(adminRes.json().error).toBe('INSUFFICIENT_ROLE');

    const ownerRes = await app.inject({ method: 'GET', url: '/api/privacy/export', headers: owner.headers });
    expect(ownerRes.statusCode).toBe(200);
  });

  it('requires authentication', async () => {
    const owner = await signup('export-auth');
    const res = await app.inject({
      method: 'GET', url: '/api/privacy/export',
      headers: { 'x-workspace-id': owner.workspaceId },
    });
    expect(res.statusCode).toBe(401);
  });
});
