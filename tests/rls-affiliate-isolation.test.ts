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

  it('blocks cross-workspace reads for clicks/conversions/improvement tasks under workspace transaction context', async () => {
    const a = await signup();
    const b = await signup();
    const ha = { cookie: a.cookie, 'x-workspace-id': a.workspaceId };

    const click = await app.inject({ method: 'POST', url: '/api/analytics/clicks', headers: ha, payload: { contentId: 'c1', offerId: 'o1', idempotencyKey: 'rls-click-1' } });
    expect(click.statusCode).toBe(201);
    const conv = await app.inject({ method: 'POST', url: '/api/affiliate/conversions', headers: ha, payload: { clickId: click.json().click.id, amountCents: 1234, commissionCents: 123, currency: 'USD', idempotencyKey: 'rls-conv-1' } });
    expect(conv.statusCode).toBe(201);
    await withWorkspaceTransaction(a.workspaceId, (tx: any) => tx.improvementTask.create({
      data: { workspaceId: a.workspaceId, title: 'RLS test task', evidence: { key: 'rls.test', verified: true }, priorityScore: 1, risk: 'low', effort: 'small', status: 'proposed' },
    }));

    // Workspace B context must not see workspace A rows.
    const bView = await withWorkspaceTransaction(b.workspaceId, async (tx: any) => {
      const clicks = await tx.affiliateClick.findMany({ where: { workspaceId: a.workspaceId } });
      const conversions = await tx.affiliateConversion.findMany({ where: { workspaceId: a.workspaceId } });
      const tasks = await tx.improvementTask.findMany({ where: { workspaceId: a.workspaceId } });
      return { clicks, conversions, tasks };
    });
    expect(bView.clicks).toHaveLength(0);
    expect(bView.conversions).toHaveLength(0);
    expect(bView.tasks).toHaveLength(0);

    // Same-workspace context can see its own rows.
    const aView = await withWorkspaceTransaction(a.workspaceId, async (tx: any) => {
      const clicks = await tx.affiliateClick.findMany({ where: { workspaceId: a.workspaceId } });
      const conversions = await tx.affiliateConversion.findMany({ where: { workspaceId: a.workspaceId } });
      const tasks = await tx.improvementTask.findMany({ where: { workspaceId: a.workspaceId } });
      return { clicks, conversions, tasks };
    });
    expect(aView.clicks.length).toBeGreaterThan(0);
    expect(aView.conversions.length).toBeGreaterThan(0);
    expect(aView.tasks.length).toBeGreaterThan(0);
  });
});
