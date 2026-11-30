/**
 * K.5 isolated endurance run over the real job queue (default 30 minutes).
 * Set K5_SOAK_MS to change the duration. Writes a machine-readable report.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { runQueueLoad } from './k5-queue-load.js';

const durationMs = Math.max(60_000, Number(process.env.K5_SOAK_MS ?? 1_800_000));
const output = process.env.K5_SOAK_REPORT || 'docs/testing/evidence/phase-k/soak-k5.json';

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
  resources: {
    minFreeMemoryMb: report.resources.minFreeMemoryMb,
    maxRssMb: report.resources.maxRssMb,
    rssGrowthMbPerMinute: report.resources.rssGrowthMbPerMinute,
    load1Max: report.resources.load1Max,
  },
  errors: report.errors,
}, null, 2));

if (report.outcome !== 'passed') process.exitCode = 1;
