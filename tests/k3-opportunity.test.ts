import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import {
  scoreProductOpportunity, affiliateOpportunities, marketResearch,
  competitorIntelligence, revenueFeedback,
} from '../src/k3-opportunity.js';

const workspaceIds: string[] = [];
let app: any;

afterAll(async () => {
  if (app) await app.close();
  await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  await prisma.$disconnect();
});

async function workspace() {
  const suffix = randomUUID();
  const email = `k3-${suffix}@x.com`;
  const signup = await app.inject({
    method: 'POST', url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: 'K3', workspaceSlug: `k3-${suffix}` },
  });
  expect(signup.statusCode).toBe(201);
  const workspaceId = signup.json().workspace.id;
  workspaceIds.push(workspaceId);
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  return { workspaceId, headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId } };
}

describe('K.3 evidence-only opportunity scoring', () => {
  it('uses configurable weights and keeps missing facts unknown', () => {
    const input = { demand: 0.8, evidenceCount: 4, commissionBps: 500, ageDays: 10 };
    const first = scoreProductOpportunity(input);
    const second = scoreProductOpportunity(input);
    expect(first.score).toBe(second.score);
    expect(first.dimensions.demand.unknown).toBe(false);
    const unknown = scoreProductOpportunity({ demand: null });
    expect(unknown.score).toBeNull();
    expect(unknown.dimensions.demand.unknown).toBe(true);
    const custom = scoreProductOpportunity(input, { demand: 1, evidence: 0, margin: 0, freshness: 0 });
    expect(custom.score).not.toBe(first.score);
  });

  it('derives opportunities, research, competitors and feedback only from stored rows', async () => {
    app = await buildServer();
    const { workspaceId, headers } = await workspace();
    const empty = await affiliateOpportunities(workspaceId);
    expect(empty.dataAvailable).toBe(false);
    expect((empty.count as any).source).toBe('NO_ROWS');

    await withWorkspaceTransaction(workspaceId, (tx: any) => tx.affiliateLink.create({
      data: {
        workspaceId, token: `k3-${randomUUID()}`, offerId: 'offer-k3',
        destinationUrl: 'https://example.test/product', commissionBps: 1200,
        disclosureText: 'Werbung',
      },
    }));
    await withWorkspaceTransaction(workspaceId, (tx: any) => tx.discoveryCandidate.create({
      data: { workspaceId, source: 'test', externalId: `ext-${randomUUID()}`, title: 'Competitor A', channel: 'creator-a' },
    }));
    await app.inject({
      method: 'POST', url: '/api/affiliate/conversions', headers,
      payload: { amountCents: 5000, commissionCents: 600, status: 'approved' },
    });

    const opportunities: any = await affiliateOpportunities(workspaceId);
    expect(opportunities.count.value).toBe(1);
    expect(opportunities.opportunities[0].liveVerified).toBe(false);
    const research: any = await marketResearch(workspaceId);
    expect(research.candidateCount.value).toBe(1);
    const competitors: any = await competitorIntelligence(workspaceId);
    expect(competitors.channels.some((entry: any) => entry.channel === 'creator-a')).toBe(true);
    const feedback: any = await revenueFeedback(workspaceId);
    expect(feedback.estimates).toBeNull();

    for (const url of ['/api/k3/opportunities', '/api/k3/research', '/api/k3/competitors', '/api/k3/revenue-feedback']) {
      const res = await app.inject({ method: 'GET', url, headers });
      expect(res.statusCode).toBe(200);
    }
  });

  it('gates A/B measurements behind a human approval and uses real values', async () => {
    const { headers } = await workspace();
    const created = await app.inject({
      method: 'POST', url: '/api/k3/experiments', headers,
      payload: { name: 'Hook A/B', metric: 'clicks', variants: [{ name: 'A' }, { name: 'B' }] },
    });
    expect(created.statusCode).toBe(201);
    const experimentId = created.json().experiment.id;
    const listed: any = await app.inject({ method: 'GET', url: '/api/k3/experiments', headers });
    const variantId = listed.json().experiments.find((e: any) => e.id === experimentId).variants[0].id;
    const unapproved = await app.inject({
      method: 'POST', url: `/api/k3/experiments/${experimentId}/measure`, headers,
      payload: { variantId, value: 5, sampleSize: 10 },
    });
    expect(unapproved.statusCode).toBe(409);
    const approved = await app.inject({ method: 'POST', url: `/api/k3/experiments/${experimentId}/approve`, headers, payload: {} });
    expect(approved.statusCode).toBe(200);
    const measured = await app.inject({
      method: 'POST', url: `/api/k3/experiments/${experimentId}/measure`, headers,
      payload: { variantId, value: 5, sampleSize: 10 },
    });
    expect(measured.statusCode).toBe(201);
    const after: any = await app.inject({ method: 'GET', url: '/api/k3/experiments', headers });
    const variant = after.json().experiments.find((e: any) => e.id === experimentId).variants[0];
    expect(variant.average).toBe(5);
    expect(variant.totalSamples).toBe(10);
  });

  it('attributes stored conversions to clicks, to content and to the unattributed bucket', async () => {
    if (!app) app = await buildServer();
    const { workspaceId } = await workspace();

    // Attributable: an approved conversion that points at a stored click.
    const click: any = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.affiliateClick.create({
      data: { workspaceId, contentId: 'content-positive' },
    }));
    await withWorkspaceTransaction(workspaceId, (tx: any) => tx.affiliateConversion.create({
      data: { workspaceId, clickId: click.id, amountCents: 5000, commissionCents: 500, status: 'approved' },
    }));
    // Not counted: a pending conversion never becomes revenue.
    await withWorkspaceTransaction(workspaceId, (tx: any) => tx.affiliateConversion.create({
      data: { workspaceId, clickId: click.id, amountCents: 700, commissionCents: 70, status: 'pending' },
    }));
    // Approved but with no stored click to attribute it to.
    await withWorkspaceTransaction(workspaceId, (tx: any) => tx.affiliateConversion.create({
      data: { workspaceId, amountCents: 300, commissionCents: 30, status: 'approved' },
    }));

    const feedback: any = await revenueFeedback(workspaceId);
    const byContent = feedback.byContent as any[];

    const attributed = byContent.find((row) => row.contentId === 'content-positive');
    expect(attributed).toMatchObject({
      conversions: 1, revenueCents: 5000, commissionCents: 500, source: 'stored_conversions',
    });

    const unattributed = byContent.find((row) => row.contentId === 'unattributed');
    expect(unattributed).toMatchObject({ conversions: 1, revenueCents: 0, commissionCents: 30 });

    expect(feedback.unattributedConversions).toBe(1);
    expect(feedback.clicks).toEqual({ value: 1, source: 'stored_rows' });
    expect(feedback.conversions).toEqual({ value: 3, source: 'stored_rows' });
    expect(feedback.confirmedCommissionCents).toEqual({ value: 530, source: 'stored_rows' });
    expect(feedback.estimates).toBeNull();
    expect(feedback.dataAvailable).toBe(true);
  });
});
