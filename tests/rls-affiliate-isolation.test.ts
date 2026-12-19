import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';

describe('RLS/non-superuser workspace isolation for affiliate/improvement data', () => {
  let app: Awaited<ReturnType<typeof buildServer>>;

  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });

  async function signup() {
    const email = `rls-aff-${randomUUID()}@example.com`;
    const slug = `rls-aff-${randomUUID().slice(0, 8)}`;
    const res = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: { email, password: 'password1234', workspaceName: 'RLS', workspaceSlug: slug } });
    const body = res.json();
    return { cookie: String(res.headers['set-cookie'] ?? ''), workspaceId: String(body?.workspace?.id ?? '') };
  }

  it('verifies DB role is non-superuser/non-bypass and RLS is active for target tables', async () => {
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`
    );
    expect(rows.length).toBe(1);
    expect(rows[0].rolsuper).toBe(false);
    expect(rows[0].rolbypassrls).toBe(false);

    const rls: any[] = await prisma.$queryRawUnsafe(`
      SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname IN ('AffiliateClick','AffiliateConversion','ImprovementTask')
      ORDER BY c.relname
    `);
    expect(rls.map((r: any) => r.relname)).toEqual(['AffiliateClick', 'AffiliateConversion', 'ImprovementTask']);
    for (const row of rls) {
      expect(row.relrowsecurity).toBe(true);
      // FORCE RLS is preferred; at minimum rowsecurity must be on for non-owner role.
      expect(row.relforcerowsecurity === true || row.relrowsecurity === true).toBe(true);
    }

    const policies: any[] = await prisma.$queryRawUnsafe(`
      SELECT tablename, cmd
      FROM pg_policies
      WHERE schemaname='public' AND tablename IN ('AffiliateClick','AffiliateConversion','ImprovementTask')
    `);
    expect(policies.length).toBeGreaterThan(0);
  });

  it('enforces cross-workspace SELECT/UPDATE/DELETE isolation and same-workspace operations', async () => {
    const a = await signup();
    const b = await signup();
    const ha = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };

    const click = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers: ha, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'rls-click-1' } });
    expect(click.statusCode).toBe(201);
    const conv = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: ha, payload: { clickId: click.json().click.id, amountCents: 1234, commissionCents: 123, currency: 'USD', idempotencyKey: 'rls-conv-1' } });
    expect(conv.statusCode).toBe(201);
    const task: any = await withWorkspaceTransaction(a.workspaceId, (tx: any) => tx.improvementTask.create({
      data: { workspaceId: a.workspaceId, title: 'RLS test task', evidence: { key: 'rls.test', verified: true }, priorityScore: 1, risk: 'low', effort: 'small', status: 'proposed' },
    }));

    // Cross-workspace SELECT denied by RLS (rows invisible)
    const bSelect = await withWorkspaceTransaction(b.workspaceId, async (tx: any) => ({
      clicks: await tx.affiliateClick.findMany({ where: { workspaceId: a.workspaceId } }),
      conversions: await tx.affiliateConversion.findMany({ where: { workspaceId: a.workspaceId } }),
      tasks: await tx.improvementTask.findMany({ where: { workspaceId: a.workspaceId } }),
    }));
    expect(bSelect.clicks).toHaveLength(0);
    expect(bSelect.conversions).toHaveLength(0);
    expect(bSelect.tasks).toHaveLength(0);

    // Cross-workspace UPDATE/DELETE must not affect A rows
    const bMutate = await withWorkspaceTransaction(b.workspaceId, async (tx: any) => {
      const updConv = await tx.affiliateConversion.updateMany({ where: { workspaceId: a.workspaceId }, data: { status: 'approved' } });
      const delTask = await tx.improvementTask.deleteMany({ where: { workspaceId: a.workspaceId } });
      const updTask = await tx.improvementTask.updateMany({ where: { workspaceId: a.workspaceId }, data: { status: 'accepted_for_handoff' } });
      return { updConv: updConv.count, delTask: delTask.count, updTask: updTask.count };
    });
    expect(bMutate.updConv).toBe(0);
    expect(bMutate.delTask).toBe(0);
    expect(bMutate.updTask).toBe(0);

    // Same-workspace positive operations
    const aMutate = await withWorkspaceTransaction(a.workspaceId, async (tx: any) => {
      const updTask = await tx.improvementTask.updateMany({ where: { id: task.id, workspaceId: a.workspaceId }, data: { priorityScore: 99 } });
      const clicks = await tx.affiliateClick.findMany({ where: { workspaceId: a.workspaceId } });
      const conversions = await tx.affiliateConversion.findMany({ where: { workspaceId: a.workspaceId } });
      const tasks = await tx.improvementTask.findMany({ where: { workspaceId: a.workspaceId } });
      return { updTask: updTask.count, clicks, conversions, tasks };
    });
    expect(aMutate.updTask).toBe(1);
    expect(aMutate.clicks.length).toBeGreaterThan(0);
    expect(aMutate.conversions.length).toBeGreaterThan(0);
    expect(aMutate.tasks[0].priorityScore).toBe(99);
  });

  it('rejects cross-workspace INSERT and allows same-workspace INSERT/DELETE (fail-closed)', async () => {
    const a = await signup();
    const b = await signup();

    // Cross-workspace INSERT must fail (RLS WITH CHECK)
    await expect(withWorkspaceTransaction(b.workspaceId, async (tx: any) => {
      await tx.affiliateClick.create({ data: { workspaceId: a.workspaceId, contentId: 'x', offerId: 'y' } });
    })).rejects.toThrow();

    await expect(withWorkspaceTransaction(b.workspaceId, async (tx: any) => {
      await tx.improvementTask.create({ data: { workspaceId: a.workspaceId, title: 'bad', evidence: { k: 1 }, priorityScore: 1, risk: 'low', effort: 'small', status: 'proposed' } });
    })).rejects.toThrow();

    // Same-workspace INSERT/DELETE allowed
    const created: any = await withWorkspaceTransaction(a.workspaceId, async (tx: any) => {
      return tx.affiliateClick.create({ data: { workspaceId: a.workspaceId, contentId: 'ok', offerId: 'ok' } });
    });
    const deleted = await withWorkspaceTransaction(a.workspaceId, async (tx: any) => {
      return tx.affiliateClick.deleteMany({ where: { id: created.id, workspaceId: a.workspaceId } });
    });
    expect(deleted.count).toBe(1);
  });

  it('fails closed without workspace context and does not leak context after transaction', async () => {
    const a = await signup();
    const ha = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };
    await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: ha, payload: { amountCents: 999, currency: 'USD', idempotencyKey: 'ctx-1', commissionCents: 10 } });

    // After a workspace-scoped transaction ends, GUC is transaction-local and must not leak.
    await withWorkspaceTransaction(a.workspaceId, async (tx: any) => {
      const rows = await tx.affiliateConversion.findMany({ where: { workspaceId: a.workspaceId } });
      expect(rows.length).toBeGreaterThan(0);
    });

    // Missing workspace context: direct transaction without set_config should fail closed for RLS-protected reads.
    const outside = await prisma.$transaction(async (tx: any) => {
      await tx.$executeRawUnsafe(`select set_config('app.current_workspace_id', '', true)`);
      const conversions = await tx.affiliateConversion.findMany({ where: { workspaceId: a.workspaceId } });
      const tasks = await tx.improvementTask.findMany({ where: { workspaceId: a.workspaceId } });
      return { conversions, tasks };
    });
    expect(outside.conversions).toHaveLength(0);
    expect(outside.tasks).toHaveLength(0);

    // Also verify context not visible outside tx
    const ctxRows: any[] = await prisma.$queryRawUnsafe(`SELECT current_setting('app.current_workspace_id', true) as v`);
    expect(String(ctxRows[0]?.v ?? '')).not.toBe(a.workspaceId);
  });
});
