import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { createJob, claimDueJobs, type JobTypeValue } from '../src/jobs.js';

describe('ClipForge reserved job isolation', () => {
  let app: Awaited<ReturnType<typeof buildServer>>;
  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => { await app.close(); await prisma.$disconnect(); });
  it('rejects generic creation even with an unchecked runtime type', async () => {
    await expect(createJob({ workspaceId: 'unused', type: 'CLIPFORGE_RENDER' as JobTypeValue, payload: {} }))
      .rejects.toThrow('CLIPFORGE_DISPATCH_DISABLED');
  });
  it('never claims reserved jobs, even with an explicit type filter', async () => {
    const key = randomUUID();
    const res = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: {
      email: key + '@example.com', password: 'password1234', workspaceName: 'ClipForge isolation', workspaceSlug: key,
    } });
    expect(res.statusCode).toBeLessThan(300);
    const ws = res.json().workspace.id;
    try {
      const reserved = await withWorkspaceTransaction<{ id: string }>(ws, tx => tx.job.create({ data: {
        workspaceId: ws, type: 'CLIPFORGE_RENDER', category: 'clipforge', payload: {}, priority: 100,
      } }));
      const normal = await createJob({ workspaceId: ws, type: 'WORKFLOW_RUN', payload: {} });
      const claimed = await claimDueJobs(ws, 'generic', { limit: 10 });
      expect(claimed.map(j => j.id)).toEqual([normal.id]);
      expect(await claimDueJobs(ws, 'explicit', { types: ['CLIPFORGE_RENDER' as JobTypeValue] })).toEqual([]);
      const unchanged = await withWorkspaceTransaction<{ status: string; attempts: number } | null>(ws, tx => tx.job.findFirst({ where: { id: reserved.id, workspaceId: ws } }));
      expect(unchanged?.status).toBe('QUEUED');
      expect(unchanged?.attempts).toBe(0);
    } finally {
      await withWorkspaceTransaction(ws, tx => tx.job.deleteMany({ where: { workspaceId: ws } }));
    }
  });
});
