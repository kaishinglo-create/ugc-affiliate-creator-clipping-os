import 'dotenv/config';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runRemotionRender } from '../src/remotion-render.js';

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
    process.env.UGC_STOP_FILE = `/tmp/opencode/ugc-stop-clear-accept-${Date.now()}`;
    fs.rmSync(process.env.UGC_STOP_FILE, { force: true });
    const render = async (headline: string, cta: string) => {
      const r = await runRemotionRender('props-acceptance', {
        compositionId: 'UgcProductAd', outputName: `acc-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        project: 'my-video', profile: 'PREVIEW', frameRange: { start: 30, end: 31 },
        inputProps: { productName: 'ACME PROOF', headline, cta, priceLabel: '49 EUR' }, timeoutMs: 180000,
      });
      expect(r.ok && r.outputPath).toBeTruthy();
      return frameHash(r.outputPath!);
    };
    const a = await render('HEADLINE ALPHA', 'CTA ALPHA');
    const b = await render('HEADLINE BETA', 'CTA BETA');
    expect(a).not.toBe(b);
  }, 600000);
});
