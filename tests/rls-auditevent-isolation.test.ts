import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent, readSystemAuditEvents } from '../lib/audit.js';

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

  it('rejects missing/empty/invalid workspaceId for non-system audit writes', async () => {
    await expect(writeAuditEvent({ type: 'bad', actor: 't', data: {} })).rejects.toThrow(/AUDIT_WORKSPACE_ID_REQUIRED/);
    await expect(writeAuditEvent({ workspaceId: '', type: 'bad', actor: 't', data: {} })).rejects.toThrow(/AUDIT_WORKSPACE_ID_REQUIRED/);
    await expect(writeAuditEvent({ workspaceId: '   ', type: 'bad', actor: 't', data: {} })).rejects.toThrow(/INVALID_AUDIT_WORKSPACE_ID|AUDIT_WORKSPACE_ID_REQUIRED/);
    await expect(writeAuditEvent({ workspaceId: 'bad/id', type: 'bad', actor: 't', data: {} })).rejects.toThrow(/INVALID_AUDIT_WORKSPACE_ID/);
  });

  it('rejects ambiguous scope and requires explicit system flag for global audit', async () => {
    const a = await signup();
    await expect(writeAuditEvent({ workspaceId: a.workspaceId, type: 'bad', actor: 't', data: {}, system: true })).rejects.toThrow(/AUDIT_SCOPE_AMBIGUOUS/);
  });

  it('system-audit is role-gated (GUC manipulation blocked, no PUBLIC privilege, authorized path works)', async () => {
    const created = await writeAuditEvent({ type: 'sys_ok', actor: 't', data: { ok: true }, system: true });
    expect(created.id).toBeTruthy();

    // Manipulated GUCs alone must NOT grant system audit read/insert.
    const leaked = await prisma.$transaction(async (tx: any) => {
      await tx.$executeRawUnsafe(`select set_config('app.current_workspace_id', '__system_audit__', true)`);
      await tx.$executeRawUnsafe(`select set_config('app.system_audit', '1', true)`);
      return tx.auditEvent.findMany({ where: { id: created.id } });
    });
    expect(leaked).toHaveLength(0);

    await expect(prisma.$transaction(async (tx: any) => {
      await tx.$executeRawUnsafe(`select set_config('app.current_workspace_id', '__system_audit__', true)`);
      await tx.$executeRawUnsafe(`select set_config('app.system_audit', '1', true)`);
      return tx.auditEvent.create({ data: { workspaceId: null, type: 'bad_sys', actor: 't', data: { bad: true } } });
    })).rejects.toThrow();

    // No PUBLIC execute on privileged system-audit functions.
    const privs: any[] = await prisma.$queryRawUnsafe(`
      SELECT has_function_privilege('public', 'write_system_audit_event(text,text,text,text,text,jsonb)', 'EXECUTE') AS write_pub,
             has_function_privilege('public', 'read_system_audit_events(text)', 'EXECUTE') AS read_pub
    `);
    expect(privs[0]?.write_pub).toBe(false);
    expect(privs[0]?.read_pub).toBe(false);

    // Authorized app path can read system audit events.
    const rows = await readSystemAuditEvents(created.id) as any[];
    expect(rows.length).toBe(1);
  });

  it('system audit rows are append-only (no direct update/delete)', async () => {
    const created = await writeAuditEvent({ type: 'sys_append_only', actor: 't', data: { ok: true }, system: true });
    // No RLS policy allows direct update/delete of NULL-workspace rows.
    const upd = await prisma.$transaction(async (tx: any) => {
      await tx.$executeRawUnsafe(`select set_config('app.current_workspace_id', '__system_audit__', true)`);
      await tx.$executeRawUnsafe(`select set_config('app.system_audit', '1', true)`);
      return tx.auditEvent.updateMany({ where: { id: created.id }, data: { type: 'mutated' } });
    });
    expect((upd as any)?.count ?? 0).toBe(0);
    const del = await prisma.$transaction(async (tx: any) => {
      await tx.$executeRawUnsafe(`select set_config('app.current_workspace_id', '__system_audit__', true)`);
      await tx.$executeRawUnsafe(`select set_config('app.system_audit', '1', true)`);
      return tx.auditEvent.deleteMany({ where: { id: created.id } });
    });
    expect((del as any)?.count ?? 0).toBe(0);
    const rows = await readSystemAuditEvents(created.id) as any[];
    expect(rows.length).toBe(1);
    expect(rows[0].type).toBe('sys_append_only');
  });
  it('uses separate owner/runtime/definer roles without runtime DDL or role escalation', async () => {
    const roleRows: any[] = await prisma.$queryRawUnsafe(`
      SELECT r.rolname, r.rolcanlogin, r.rolsuper, r.rolbypassrls,
        pg_has_role(current_user, r.oid, 'MEMBER') AS runtime_member
      FROM pg_roles r WHERE r.rolname IN ('ugc_migrator', 'ugc_os_app', 'ugc_audit_definer')
      ORDER BY r.rolname
    `);
    expect(roleRows).toHaveLength(3);
    const roles = Object.fromEntries(roleRows.map((row) => [row.rolname, row]));
    expect(roles.ugc_audit_definer.rolcanlogin).toBe(false);
    expect(roles.ugc_audit_definer.rolsuper).toBe(false);
    expect(roles.ugc_audit_definer.rolbypassrls).toBe(false);
    expect(roles.ugc_audit_definer.runtime_member).toBe(false);
    expect(roles.ugc_migrator.runtime_member).toBe(false);
    expect(roles.ugc_os_app.rolcanlogin).toBe(true);
    await expect(prisma.$executeRawUnsafe('SET ROLE ugc_audit_definer')).rejects.toThrow();
    await expect(prisma.$executeRawUnsafe('SET ROLE ugc_migrator')).rejects.toThrow();
    await expect(prisma.$executeRawUnsafe('ALTER TABLE public."AuditEvent" NO FORCE ROW LEVEL SECURITY')).rejects.toThrow();

    const defs: any[] = await prisma.$queryRawUnsafe(`
      SELECT p.proname, pg_get_functiondef(p.oid) AS definition,
        owner.rolname AS owner_name
      FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
        JOIN pg_roles owner ON owner.oid=p.proowner
      WHERE n.nspname='public' AND p.proname IN ('write_system_audit_event','read_system_audit_events')
    `);
    expect(defs).toHaveLength(2);
    for (const def of defs) {
      expect(def.owner_name).toBe('ugc_audit_definer');
      expect(def.definition).not.toMatch(/ALTER TABLE|NO FORCE ROW LEVEL SECURITY/i);
    }
  });

  it('keeps forced RLS enabled during concurrent system and workspace audit operations', async () => {
    const a = await signup();
    const results = await Promise.all(Array.from({ length: 8 }, async (_, i) => {
      if (i % 2 === 0) {
        return writeAuditEvent({ type: 'parallel_system', actor: 'test', data: { i }, system: true });
      }
      return writeAuditEvent({ workspaceId: a.workspaceId, type: 'parallel_workspace', actor: 'test', data: { i } });
    }));
    expect(results).toHaveLength(8);
    expect(new Set(results.map((result: any) => result.id)).size).toBe(8);
    const rls: any[] = await prisma.$queryRawUnsafe(`
      SELECT relrowsecurity, relforcerowsecurity FROM pg_class
      WHERE oid='public."AuditEvent"'::regclass
    `);
    expect(rls[0].relrowsecurity).toBe(true);
    expect(rls[0].relforcerowsecurity).toBe(true);
  });

});
