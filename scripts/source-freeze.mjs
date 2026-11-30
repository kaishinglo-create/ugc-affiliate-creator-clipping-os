#!/usr/bin/env node
/**
 * Deterministic source freeze for acceptance evidence.
 *
 * Hashes every file in the code roots plus package.json/tsconfig.json,
 * including untracked additions, excluding src/generated and .env files.
 * Output: docs/testing/evidence/phase-k/source-freeze.json (override with
 * FREEZE_REPORT). The overall hash is the SHA-256 of the sorted
 * `path:sha256\n` lines.
 */
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = resolve(ROOT, process.env.FREEZE_REPORT || 'docs/testing/evidence/phase-k/source-freeze.json');
const ROOTS = ['lib', 'prisma', 'public', 'scripts', 'src', 'tests'];

function walk(relativePath) {
  const absolute = join(ROOT, relativePath);
  let stat;
  try { stat = statSync(absolute); } catch { return []; }
  if (stat.isFile()) return [relativePath];
  const files = [];
  for (const entry of readdirSync(absolute, { withFileTypes: true })) {
    const child = relativePath ? `${relativePath}/${entry.name}` : entry.name;
    if (child === 'src/generated' || child.startsWith('src/generated/')) continue;
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    if (entry.isDirectory()) files.push(...walk(child));
    else if (entry.isFile()) files.push(child);
  }
  return files;
}

const files = [...new Set([...ROOTS.flatMap(walk), 'package.json', 'tsconfig.json'])]
  .filter((file) => !/(^|\/)\.env($|\.)/.test(file))
  .sort();

const entries = files.map((file) => ({
  file,
  sha256: createHash('sha256').update(readFileSync(join(ROOT, file))).digest('hex'),
}));
const overall = createHash('sha256')
  .update(entries.map((entry) => `${entry.file}:${entry.sha256}\n`).join(''))
  .digest('hex');
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
const branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim();
const report = {
  frozenAt: new Date().toISOString(),
  branch,
  head,
  count: entries.length,
  overall,
  roots: ROOTS,
  includesGenerated: false,
  includesEnvFiles: false,
  files: entries.map((entry) => ({ file: entry.file, sha256: entry.sha256 })),
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ frozenAt: report.frozenAt, branch, head, count: report.count, overall, report: relative(ROOT, OUT) }, null, 2));
