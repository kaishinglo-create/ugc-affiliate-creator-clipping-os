import { readdir, open } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join } from 'node:path';

export async function workspaceHistory(workspaceId: string, dir = process.env.PHASE_J_HISTORY_DIR) {
  if (!dir) return { workspaceId, available: false, samples: [] };
  const names = (await readdir(dir)).filter(n => /^\d{4}-\d{2}-\d{2}T[\d.-]+Z-[a-f0-9-]{36}\.json$/.test(n)).sort().slice(-288);
  const samples = [];
  for (const name of names) {
    try {
      const file = await open(join(dir, name), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
      try {
        const stat = await file.stat();
        if (!stat.isFile() || stat.size > 2_000_000) continue;
        const record = JSON.parse(await file.readFile('utf8'));
        const w = record.report?.workspaces?.find((x: any) => x.workspaceId === workspaceId);
        if (!w || !Number.isFinite(Date.parse(w.measuredAt))) continue;
        const values = [w.jobs?.queued, w.jobs?.deadLetter, w.incidents?.criticalOpen];
        if (!values.every(v => Number.isSafeInteger(v) && v >= 0)) continue;
        samples.push({ measuredAt: w.measuredAt, queued: values[0], deadLetter: values[1], criticalOpen: values[2] });
      } finally { await file.close(); }
    } catch { /* Rotated or invalid record: never fabricate a sample. */ }
  }
  return { workspaceId, available: true, samples };
}
