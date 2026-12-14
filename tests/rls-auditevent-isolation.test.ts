import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';

describe('Package 02 RLS isolation for AuditEvent/Job', () => {
  let app: Awaited<ReturnType<typeof buildServer>>;
  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  async function signup() {
    const email = `rls-core-${randomUUID()}@example.com`;
    const slug = `rls-core-${randomUUID().slice(0, 8)}`;
    const res = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'RLS', workspaceSlug: slug } });
    const body = res.json();
    return { workspaceId: String(body?.workspace?.id ?? '') };
  }

  it('verifies DB role is non-superuser/nobypassrls and AuditEvent RLS is enabled+forced', async () => {
    const rows: any[] = await prisma.$queryRawUnsafe(`SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`);
    expect(rows[0].rolsuper).toBe(false);
    expect(rows[0].rolbypassrls).toBe(false);
    const rls: any[] = await prisma.$queryRawUnsafe(`
      SELECT relrowsecurity, relforcerowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
      WHERE n.nspname='public' AND c.relname='AuditEvent'`);
    expect(rls[0]?.relrowsecurity).toBe(true);
    expect(rls[0]?.relforcerowsecurity).toBe(true);
  });

  it('enforces RLS on AuditEvent and Job (cross-workspace INSERT/SELECT/UPDATE/DELETE blocked)', async () => {
    const a = await signup();
    const b = await signup();

    const job = await withWorkspaceTransaction<{ id: string }>(a.workspaceId, (tx: any) => tx.job.create({
      data: { workspaceId: a.workspaceId, type: 'WORKFLOW_RUN', status: 'QUEUED', payload: { test: true }, maxAttempts: 1 },
      select: { id: true },
    }));
    const audit = await withWorkspaceTransaction<{ id: string }>(a.workspaceId, (tx: any) => tx.auditEvent.create({
      data: { workspaceId: a.workspaceId, type: 'rls_test', actor: 'test', data: { ok: true } },
      select: { id: true },
    }));

    await expect(withWorkspaceTransaction(b.workspaceId, (tx: any) => tx.job.create({
      data: { workspaceId: a.workspaceId, type: 'WORKFLOW_RUN', status: 'QUEUED', payload: { bad: true }, maxAttempts: 1 }
    }))).rejects.toThrow();
    await expect(withWorkspaceTransaction(b.workspaceId, (tx: any) => tx.auditEvent.create({
      data: { workspaceId: a.workspaceId, type: 'rls_bad', actor: 'bad', data: { bad: true } }
    }))).rejects.toThrow();

    const bView = await withWorkspaceTransaction(b.workspaceId, async (tx: any) => ({
      jobs: await tx.job.findMany({ where: { id: job.id, workspaceId: a.workspaceId } }),
      audits: await tx.auditEvent.findMany({ where: { id: audit.id, workspaceId: a.workspaceId } }),
      updJob: (await tx.job.updateMany({ where: { id: job.id, workspaceId: a.workspaceId }, data: { status: 'FAILED' } })).count,
      delJob: (await tx.job.deleteMany({ where: { id: job.id, workspaceId: a.workspaceId } })).count,
      updAudit: (await tx.auditEvent.updateMany({ where: { id: audit.id, workspaceId: a.workspaceId }, data: { type: 'mutated' } })).count,
      delAudit: (await tx.auditEvent.deleteMany({ where: { id: audit.id, workspaceId: a.workspaceId } })).count,
    }));
    expect(bView.jobs).toHaveLength(0);
    expect(bView.audits).toHaveLength(0);
    expect(bView.updJob).toBe(0);
    expect(bView.delJob).toBe(0);
    expect(bView.updAudit).toBe(0);
    expect(bView.delAudit).toBe(0);

    const aView = await withWorkspaceTransaction(a.workspaceId, async (tx: any) => ({
      jobs: await tx.job.findMany({ where: { id: job.id, workspaceId: a.workspaceId } }),
      audits: await tx.auditEvent.findMany({ where: { id: audit.id, workspaceId: a.workspaceId } }),
    }));
    expect(aView.jobs).toHaveLength(1);
    expect(aView.audits).toHaveLength(1);
  });

  it('fails closed for AuditEvent when workspace context is missing/empty', async () => {
    const a = await signup();
    await withWorkspaceTransaction(a.workspaceId, (tx: any) => tx.auditEvent.create({
      data: { workspaceId: a.workspaceId, type: 'ctx_test', actor: 'test', data: { ok: true } }
    }));

    const outside = await prisma.$transaction(async (tx: any) => {
      await tx.$executeRawUnsafe(`select set_config('app.current_workspace_id', '', true)`);
      const rows = await tx.auditEvent.findMany({ where: { workspaceId: a.workspaceId } });
      return rows;
    });
    expect(outside).toHaveLength(0);
  });
});
