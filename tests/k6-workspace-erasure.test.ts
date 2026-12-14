import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { withSystemAuditTransaction } from '../lib/audit.js';
import { registerUpload } from '../src/media-ingest.js';
import { workspaceMediaRoot } from '../src/media-workspace.js';
import { eraseWorkspace } from '../src/workspace-erasure.js';

const workspaceIds: string[] = [];
const agentKeys: string[] = [];
let app: any;

beforeAll(async () => {
  vi.stubEnv('PHASE_K_RECOVERY_STOP_FILE', `/tmp/opencode/k6-no-stop-${process.pid}`);
  app = await buildServer();
});

afterAll(async () => {
  vi.unstubAllEnvs();
  if (app) await app.close();
  for (const workspaceId of workspaceIds) {
    await rm(workspaceMediaRoot(workspaceId), { recursive: true, force: true }).catch(() => undefined);
  }
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  if (agentKeys.length) await prisma.agent.deleteMany({ where: { key: { in: agentKeys } } });
  await prisma.$disconnect();
});

async function workspace(role = 'OWNER') {
  const suffix = randomUUID();
  const email = `k6-${suffix}@x.com`;
  const slug = `k6-${suffix}`;
  const signup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: 'K6 erasure', workspaceSlug: slug },
  });
  expect(signup.statusCode).toBe(201);
  const workspaceId = signup.json().workspace.id as string;
  workspaceIds.push(workspaceId);
  if (role !== 'OWNER') {
    await prisma.membership.update({
      where: { userId_workspaceId: { userId: signup.json().user.id, workspaceId } },
      data: { role: role as any },
    });
  }
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  expect(login.statusCode).toBe(200);
  return {
    workspaceId,
    slug,
    userId: signup.json().user.id as string,
    headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId },
  };
}

describe('K.6 owner-only workspace erasure', () => {
  it('rejects missing confirmation and a mismatched workspace slug without deleting data', async () => {
    const { workspaceId, headers } = await workspace();
    await withWorkspaceTransaction(workspaceId, (tx: any) => tx.item.create({ data: { workspaceId, title: 'keep me' } }));

    const noConfirm = await app.inject({
      method: 'POST', url: '/api/privacy/workspace-erasure', headers,
      payload: { workspaceSlug: 'anything' },
    });
    expect(noConfirm.statusCode).toBe(400);
    expect(noConfirm.json().error).toBe('CONFIRM_REQUIRED');

    const wrongSlug = await app.inject({
      method: 'POST', url: '/api/privacy/workspace-erasure', headers,
      payload: { confirm: true, workspaceSlug: 'wrong-slug' },
    });
    expect(wrongSlug.statusCode).toBe(400);
    expect(wrongSlug.json().error).toBe('CONFIRMATION_MISMATCH');

    expect(await prisma.workspace.findUnique({ where: { id: workspaceId } })).not.toBeNull();
    expect(await withWorkspaceTransaction(workspaceId, (tx: any) => tx.item.count({ where: { workspaceId } }))).toBe(1);
  });

  it('rejects admins and non-members', async () => {
    const admin = await workspace('ADMIN');
    const outsider = await workspace();
    const nonMember = await app.inject({
      method: 'POST', url: '/api/privacy/workspace-erasure',
      headers: { ...outsider.headers, 'x-workspace-id': admin.workspaceId },
      payload: { confirm: true, workspaceSlug: admin.slug },
    });
    expect(nonMember.statusCode).toBe(403);
    expect(nonMember.json().error).toBe('NOT_A_WORKSPACE_MEMBER');

    const adminAttempt = await app.inject({
      method: 'POST', url: '/api/privacy/workspace-erasure', headers: admin.headers,
      payload: { confirm: true, workspaceSlug: admin.slug },
    });
    expect(adminAttempt.statusCode).toBe(403);
    expect(adminAttempt.json().error).toBe('INSUFFICIENT_ROLE');
    expect(await prisma.workspace.findUnique({ where: { id: admin.workspaceId } })).not.toBeNull();
  });

  it('erases all workspace rows, non-cascading references, media files and leaves other workspaces intact', async () => {
    const owner = await workspace();
    const other = await workspace();
    const agentKey = `k6-agent-${randomUUID()}`;
    agentKeys.push(agentKey);
    await prisma.agent.create({ data: { key: agentKey, name: 'K6 test agent', toolPermissions: [] } });

    await withWorkspaceTransaction(owner.workspaceId, (tx: any) =>
      tx.item.create({ data: { workspaceId: owner.workspaceId, title: 'erase me' } }));
    await withWorkspaceTransaction(other.workspaceId, (tx: any) =>
      tx.item.create({ data: { workspaceId: other.workspaceId, title: 'other workspace' } }));
    const media: any = await registerUpload({
      workspaceId: owner.workspaceId,
      name: 'erase-me.mp4',
      mimeType: 'video/mp4',
      data: Buffer.from('k6-erasure-media'),
      rights: 'AUTHORIZED',
    });
    expect(existsSync(media.storagePath)).toBe(true);

    await withWorkspaceTransaction(owner.workspaceId, async (tx: any) => {
      await tx.job.create({
        data: {
          workspaceId: owner.workspaceId,
          type: 'PHASE_G_PIPELINE',
          payload: { k6: true },
          idempotencyKey: 'k6-erasure-job',
        },
      });
      await tx.auditEvent.create({
        data: { workspaceId: owner.workspaceId, type: 'k6_erasure_evidence', actor: 'test' },
      });
      await tx.agentRun.create({
        data: {
          agentKey,
          workspaceId: owner.workspaceId,
          userId: owner.userId,
          status: 'completed',
          input: { k6: true },
        },
      });
    });

    const erased = await app.inject({
      method: 'POST', url: '/api/privacy/workspace-erasure', headers: owner.headers,
      payload: { confirm: true, workspaceSlug: owner.slug },
    });
    expect(erased.statusCode).toBe(200);
    expect(erased.json().erasure).toMatchObject({
      workspaceId: owner.workspaceId,
      deleted: { items: 1, jobs: 1, mediaSources: 1, memberships: 1, agentRuns: 1, auditEvents: 1 },
      media: { rootRemoved: true, filesOutsideRoot: 0 },
    });

    expect(await prisma.workspace.findUnique({ where: { id: owner.workspaceId } })).toBeNull();
    const remaining = await withWorkspaceTransaction(owner.workspaceId, async (tx: any) => ({
      items: await tx.item.count({ where: { workspaceId: owner.workspaceId } }),
      jobs: await tx.job.count({ where: { workspaceId: owner.workspaceId } }),
      mediaSources: await tx.mediaSource.count({ where: { workspaceId: owner.workspaceId } }),
      memberships: await tx.membership.count({ where: { workspaceId: owner.workspaceId } }),
      auditEvents: await tx.auditEvent.count({ where: { workspaceId: owner.workspaceId } }),
      agentRuns: await tx.agentRun.count({ where: { workspaceId: owner.workspaceId } }),
    }));
    expect(remaining).toEqual({ items: 0, jobs: 0, mediaSources: 0, memberships: 0, auditEvents: 0, agentRuns: 0 });
    expect(existsSync(media.storagePath)).toBe(false);
    expect(existsSync(workspaceMediaRoot(owner.workspaceId))).toBe(false);

    // Unrelated workspace and its rows are untouched.
    expect(await prisma.workspace.findUnique({ where: { id: other.workspaceId } })).not.toBeNull();
    expect(await withWorkspaceTransaction(other.workspaceId, (tx: any) => tx.item.count({ where: { workspaceId: other.workspaceId } }))).toBe(1);

    const receipts = await withSystemAuditTransaction<Array<{ data: unknown }>>((tx: any) => tx.auditEvent.findMany({
      where: { workspaceId: null, type: 'workspace_erasure_completed' },
      orderBy: { createdAt: 'desc' }, take: 10,
    }));
    const receipt = receipts.find((row) => (row.data as any)?.erasedWorkspaceId === owner.workspaceId);
    expect(receipt).toBeDefined();
    expect((receipt as { data: unknown }).data).toMatchObject({ erasedWorkspaceId: owner.workspaceId, legalComplianceClaimed: false });
    expect(JSON.stringify((receipt as { data: unknown }).data)).not.toContain('ugc-media');
    expect(JSON.stringify((receipt as { data: unknown }).data)).not.toContain('/tmp');

    const afterErase = await app.inject({
      method: 'GET', url: '/api/items', headers: owner.headers,
    });
    expect(afterErase.statusCode).toBe(403);
    expect(afterErase.json().error).toBe('NOT_A_WORKSPACE_MEMBER');
  });

  it('refuses to erase an unknown workspace through the service', async () => {
    await expect(eraseWorkspace({
      workspaceId: `missing-${randomUUID()}`,
      actorUserId: 'test',
      confirm: true,
      confirmSlug: 'missing',
    })).rejects.toMatchObject({ message: 'WORKSPACE_NOT_FOUND', statusCode: 404 });
  });
});
