/**
 * K.5 short queue load test (default 30 s). For the endurance run use
 * scripts/k5-soak.ts.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { runQueueLoad } from './k5-queue-load.js';

const durationMs = Math.max(5_000, Number(process.env.K5_LOAD_MS ?? 30_000));
const output = process.env.K5_LOAD_REPORT || 'docs/testing/evidence/phase-k/load-test.json';

const report = await runQueueLoad({ durationMs });
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);

console.log(JSON.stringify({
  outcome: report.outcome,
  durationMs: report.durationMs,
  jobs: report.jobs,
  throughputPerSecond: report.throughputPerSecond,
  latencyMs: report.latencyMs,
  finalCounts: report.finalCounts,
  integrity: report.integrity,
  rssGrowthMbPerMinute: report.resources.rssGrowthMbPerMinute,
  errors: report.errors.length,
}, null, 2));

if (report.outcome !== 'passed') process.exitCode = 1;
