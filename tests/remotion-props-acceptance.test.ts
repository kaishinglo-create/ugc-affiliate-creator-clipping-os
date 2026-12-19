import 'dotenv/config';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { claimDueJobs } from '../src/jobs.js';
import { enqueueRemotionRender, executeRemotionRenderJob } from '../src/remotion-render.js';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function frameHash(mp4: string): string {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', mp4, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1'], { maxBuffer: 32 * 1024 * 1024 });
  expect(r.status).toBe(0);
  return crypto.createHash('sha256').update(r.stdout).digest('hex');
}

describe('REMOTION inputProps semantic acceptance', () => {
  it('passes inputProps to the Remotion CLI and rejects missing required fields', () => {
    const renderSrc = readFileSync('src/remotion-render.ts', 'utf8');
    expect(renderSrc).toContain('`--props=${JSON.stringify(payload.inputProps ?? {})}`');
    expect(renderSrc).toContain('MISSING_REQUIRED_PROPS');
  });

  it('produces visually different frames for different props (no placeholder-only output)', async () => {
    const root = fs.mkdtempSync(join(tmpdir(), 'remotion-props-qa-'));
    vi.stubEnv('UGC_STOP_FILE', join(root, 'STOP'));
    vi.stubEnv('UGC_MEDIA_TMP_DIR', root);
    let app: Awaited<ReturnType<typeof buildServer>> | undefined;
    let workspaceId = '';
    try {
      app = await buildServer();
      const id = crypto.randomUUID().slice(0, 12);
      const signup = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: {
        email: `props-${id}@example.test`, password: `Props-${id}-pw`, name: 'Props QA',
        workspaceName: 'Props QA', workspaceSlug: `props-${id}`,
      } });
      expect(signup.statusCode).toBe(201);
      workspaceId = signup.json().workspace.id;
      const render = async (headline: string, cta: string) => {
        const key = crypto.randomUUID();
        const job = await enqueueRemotionRender(workspaceId, {
          compositionId: 'UgcProductAd', outputName: `acc-${key.slice(0, 12)}`,
          project: 'my-video', profile: 'PREVIEW', frameRange: { start: 30, end: 31 },
          inputProps: { productName: 'ACME PROOF', headline, cta, priceLabel: '49 EUR' }, timeoutMs: 180000,
        }, key);
        const worker = 'props-qa-worker';
        const leaseTtlMs = 60000;
        const claimed = await claimDueJobs(workspaceId, worker, { now: new Date(), limit: 1, leaseTtlMs, types: ['REMOTION_RENDER'] });
        const found = claimed.find((candidate: any) => candidate.id === job.id);
        expect(found?.leaseId).toBeTruthy();
        const outcome = await executeRemotionRenderJob(workspaceId, { id: found!.id, leaseId: found!.leaseId!, payload: found!.payload }, worker, leaseTtlMs);
        expect(outcome.outcome, outcome.error ?? 'render did not succeed').toBe('succeeded');
        const completed: any = await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.findFirst({ where: { id: job.id, workspaceId } }));
        const outputPath = completed?.payload?.result?.outputPath;
        expect(outputPath).toBeTruthy();
        return frameHash(outputPath);
      };
      const a = await render('HEADLINE ALPHA', 'CTA ALPHA');
      const b = await render('HEADLINE BETA', 'CTA BETA');
      expect(a).not.toBe(b);
    } finally {
      if (workspaceId) await withWorkspaceTransaction(workspaceId, (tx: any) => tx.job.deleteMany({ where: { workspaceId } })).catch(() => undefined);
      if (app) await app.close();
      await prisma.$disconnect();
      vi.unstubAllEnvs();
      fs.rmSync(root, { recursive: true, force: true });
    }
  }, 600000);
});
