// Resource-aware sequential Vitest batch runner with resume and machine-readable results.
// Usage: node scripts/test-batch-runner.mjs [--batch-size=12] [--workers=2]
//        [--batch-timeout-ms=240000] [--out-dir=...] [--resume]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, def) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : def;
};
const flag = (name) => process.argv.includes(`--${name}`);

const batchSize = Math.max(1, Number(arg('batch-size', '12')) || 12);
const workers = Math.max(1, Number(arg('workers', '2')) || 2);
const batchTimeoutMs = Math.max(30_000, Number(arg('batch-timeout-ms', '240000')) || 240_000);
const outDir = path.resolve(repoRoot, arg('out-dir', 'docs/testing/evidence/full-regression-20261212'));
const resume = flag('resume');
fs.mkdirSync(outDir, { recursive: true });

function listTests(dir, acc = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listTests(full, acc);
    else if (entry.isFile() && /\.test\.ts$/.test(entry.name)) acc.push(path.relative(repoRoot, full));
  }
  return acc;
}

const all = listTests(path.join(repoRoot, 'tests')).sort();
const statePath = path.join(outDir, 'state.json');
let state = { completed: {}, startedAt: new Date().toISOString(), batches: [] };
if (resume && fs.existsSync(statePath)) {
  try {
    const prior = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    state = { ...state, ...prior, resumedAt: new Date().toISOString() };
  } catch { /* ignore corrupt state, start fresh */ }
}

const pending = all.filter((f) => !state.completed[f]);
console.log(JSON.stringify({ all: all.length, pending: pending.length, batchSize, workers }));

function runBatch(files, index) {
  return new Promise((resolve) => {
    const logPath = path.join(outDir, `batch-${String(index).padStart(3, '0')}.log`);
    const log = fs.createWriteStream(logPath);
    const args = ['node_modules/vitest/vitest.mjs', 'run', `--maxWorkers=${workers}`, ...files];
    const child = spawn(process.execPath, args, { cwd: repoRoot, stdio: ['ignore', 'pipe', 'pipe'] });
    let output = '';
    let timedOut = false;
    const capture = (chunk) => { const s = String(chunk); output += s; log.write(s); };
    child.stdout.on('data', capture);
    child.stderr.on('data', capture);
    const timer = setTimeout(() => { timedOut = true; try { child.kill('SIGTERM'); } catch { /* */ } }, batchTimeoutMs);
    const started = Date.now();
    child.on('close', (code) => {
      clearTimeout(timer);
      log.end();
      const durationMs = Date.now() - started;
      const filesMatch = output.match(/Test Files\s+(\d+) passed \((\d+)\)/);
      const testsMatch = output.match(/Tests\s+(\d+) passed \((\d+)\)/);
      const classify = timedOut ? 'TIMEOUT' : code === 0 ? 'PASS' : 'FAIL';
      resolve({ index, files, exitCode: code, classify, durationMs, log: path.relative(repoRoot, logPath),
        passedFiles: filesMatch ? Number(filesMatch[1]) : null,
        totalFiles: filesMatch ? Number(filesMatch[2]) : null,
        passedTests: testsMatch ? Number(testsMatch[1]) : null,
        totalTests: testsMatch ? Number(testsMatch[2]) : null });
    });
  });
}

for (let i = 0; i < pending.length; i += batchSize) {
  const batch = pending.slice(i, i + batchSize);
  const batchIndex = state.batches.length;
  const result = await runBatch(batch, batchIndex);
  state.batches.push(result);
  for (const f of batch) state.completed[f] = { status: result.classify, batch: batchIndex };
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
  console.log(JSON.stringify({ batch: batchIndex, files: batch.length, status: result.classify, exitCode: result.exitCode, durationMs: result.durationMs }));
}

const summary = {
  generatedAt: new Date().toISOString(),
  totalFiles: all.length,
  completedFiles: Object.keys(state.completed).length,
  pass: Object.values(state.completed).filter((v) => v.status === 'PASS').length,
  fail: Object.values(state.completed).filter((v) => v.status === 'FAIL').length,
  timeout: Object.values(state.completed).filter((v) => v.status === 'TIMEOUT').length,
  batches: state.batches,
};
fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ done: true, ...summary, batches: summary.batches.length }));
