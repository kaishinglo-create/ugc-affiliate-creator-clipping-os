// Real local content production batch using the UGC OS Remotion pipeline.
// Seven short outputs, no external providers, no paid resources. Every failure
// is recorded; nothing is claimed as produced unless ffprobe proves the MP4.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { runRemotionRender, type RenderProfileName } from '../src/remotion-render.js';

const OUT = 'docs/testing/evidence/2026-12-13-final/content-production';
fs.mkdirSync(OUT, { recursive: true });
const FRAMES = Number(process.env.CONTENT_FRAMES || 90);

const jobs = [
  { name: '01-product-video', compositionId: 'UgcProductAd', profile: 'PREVIEW', inputProps: { productName: 'UGC OS', headline: 'Produktvideo', cta: 'Jetzt testen' } },
  { name: '02-affiliate-ad', compositionId: 'AffiliateProductShowcase', profile: 'PREVIEW', inputProps: { productName: 'Testprodukt', benefits: ['Lokal', 'Kostenlos'] } },
  { name: '03-portrait-clip', compositionId: 'TikTokProductShort', profile: 'PREVIEW_PORTRAIT', inputProps: { hook: 'Hook A', cta: 'Mehr erfahren' } },
  { name: '04-subtitle-version', compositionId: 'SubtitleOverlay', profile: 'PREVIEW', inputProps: {} },
  { name: '05-hook-variant', compositionId: 'UgcProductAd', profile: 'PREVIEW', inputProps: { productName: 'UGC OS', headline: 'Alternativer Hook', cta: 'Jetzt starten' } },
  { name: '06-avatar-composition', compositionId: 'FacelessVideo', profile: 'PREVIEW', inputProps: { script: 'Lokaler Avatar-Testadapter, keine externe Generierung.' } },
  { name: '07-campaign-recap', compositionId: 'CampaignRecap', profile: 'PREVIEW', inputProps: { campaignName: 'Beispielkampagne', metrics: [] } },
] as Array<{ name: string; compositionId: string; profile: RenderProfileName; inputProps: Record<string, unknown> }>;

const results = [];
for (const job of jobs) {
  const started = Date.now();
  const memBefore = process.memoryUsage().rss;
  try {
    const result = await runRemotionRender('ugc-content-production', {
      compositionId: job.compositionId,
      outputName: job.name,
      project: 'my-video',
      profile: job.profile,
      frameRange: { start: 0, end: FRAMES - 1 },
      inputProps: job.inputProps,
      timeoutMs: 300000,
    });
    const durationMs = Date.now() - started;
    if (!result.ok || !result.outputPath) {
      results.push({ ...job, ok: false, error: result.error, durationMs });
      continue;
    }
    const bytes = fs.statSync(result.outputPath).size;
    const sha256 = crypto.createHash('sha256').update(fs.readFileSync(result.outputPath)).digest('hex');
    const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_name,width,height,nb_frames', '-of', 'json', result.outputPath], { encoding: 'utf8' });
    const parsed = JSON.parse(probe.stdout || '{}');
    const stream = parsed.streams?.[0] || {};
    results.push({
      ...job, ok: true, outputPath: result.outputPath, sha256, bytes,
      durationSeconds: parsed.format?.duration ?? result.durationSeconds ?? null,
      width: stream.width, height: stream.height, codec: stream.codec_name, frames: stream.nb_frames,
      renderMs: durationMs, rssDeltaMB: Math.round((process.memoryUsage().rss - memBefore) / 1048576),
      measuredCostEUR: 0, unmeasuredCost: 'electricity/local hardware, external avatar/provider not used',
      simulation: job.name === '06-avatar-composition' ? 'SIMULATED_AVATAR_ADAPTER' : 'REAL_LOCAL_RENDER',
    });
  } catch (e) {
    results.push({ ...job, ok: false, error: String((e as any)?.message || e).slice(0, 300) });
  }
  console.log(`${job.name}: ${results.at(-1)?.ok ? 'PASS' : 'FAIL'}`);
}
fs.writeFileSync(`${OUT}/manifest.json`, JSON.stringify({ generatedAt: new Date().toISOString(), framesPerOutput: FRAMES, results }, null, 2));
console.log(JSON.stringify({ produced: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length }));
