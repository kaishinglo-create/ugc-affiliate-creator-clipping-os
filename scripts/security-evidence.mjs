#!/usr/bin/env node
/**
 * Reusable security evidence: tracked/untracked secret scan, .env tracking
 * check and paid-provider dependency check. Never prints secret values.
 *
 * Usage: node scripts/security-evidence.mjs
 * Exit 0 = no findings, 1 = findings or scan error.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT = join(ROOT, 'docs', 'testing', 'evidence', 'phase-k', 'security-evidence.json');
const SCAN_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.md', '.yml', '.yaml',
  '.sh', '.sql', '.prisma', '.txt', '.html', '.css', '.toml', '.ini', '.conf',
]);
const SKIP_DIRS = ['node_modules/', '.git/', 'dist/', 'docs/testing/evidence/', '.opencode/'];
const SKIP_FILES = new Set(['package-lock.json', '.env']);

function gitFiles(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);
}

function isScannable(file) {
  if (SKIP_FILES.has(file)) return false;
  if (SKIP_DIRS.some((dir) => file.startsWith(dir))) return false;
  const dot = file.lastIndexOf('.');
  const ext = dot === -1 ? '' : file.slice(dot);
  return SCAN_EXTENSIONS.has(ext) || file === '.env.example';
}

function parseEnv(text) {
  const values = {};
  for (const line of text.split('\n')) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values[match[1]] = value;
  }
  return values;
}

const report = {
  at: new Date().toISOString(),
  outcome: 'running',
  checkedFiles: 0,
  checkedValues: 0,
  trackedEnvFile: null,
  paidProviderDeps: [],
  patternMatches: [],
  valueMatches: [],
  errors: [],
};

try {
  const tracked = gitFiles(['ls-files', '-z']);
  const untracked = gitFiles(['ls-files', '-z', '--others', '--exclude-standard']);
  const files = [...new Set([...tracked, ...untracked])].filter(isScannable);
  report.checkedFiles = files.length;
  report.trackedEnvFile = tracked.includes('.env');

  const envPath = join(ROOT, '.env');
  const secrets = [];
  if (existsSync(envPath)) {
    const env = parseEnv(readFileSync(envPath, 'utf8'));
    for (const key of ['SESSION_JWT_SECRET', 'DATABASE_URL', 'OLLAMA_API_KEY', 'MECE_DASHBOARD_TOKEN', 'PHASE_J_BACKUP_KEY_BASE64']) {
      const value = env[key];
      if (value && value.length >= 8) secrets.push({ key, value });
    }
  }
  report.checkedValues = secrets.length;

  const patterns = [
    { name: 'aws_access_key', re: /AKIA[0-9A-Z]{16}/g },
    { name: 'github_token', re: /gh[pousr]_[A-Za-z0-9]{36,}/g },
    { name: 'private_key_header', re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
    { name: 'openai_style_key', re: /sk-[A-Za-z0-9]{32,}/g },
    { name: 'slack_token', re: /xox[baprs]-[A-Za-z0-9-]{10,}/g },
  ];

  for (const file of files) {
    let text;
    try {
      text = readFileSync(join(ROOT, file), 'utf8');
    } catch (error) {
      report.errors.push({ file, error: String(error?.message ?? error) });
      continue;
    }
    if (text.includes('\0')) continue;
    for (const { key, value } of secrets) {
      if (text.includes(value)) report.valueMatches.push({ file, secret: key });
    }
    for (const { name, re } of patterns) {
      re.lastIndex = 0;
      if (re.test(text)) report.patternMatches.push({ file, pattern: name });
    }
  }

  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  report.paidProviderDeps = Object.keys(deps).filter((name) =>
    /^(openai|@anthropic-ai\/sdk|@google\/generative-ai|cohere-ai|groq-sdk|replicate|mistralai|@mistralai\/mistralai)$/.test(name));

  const paidEndpoint = /api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com|api\.mistral\.ai|api\.cohere\.ai|api\.groq\.com/;
  report.paidProviderEndpoints = files
    .filter((file) => file.startsWith('src/') && !file.startsWith('src/generated/'))
    .filter((file) => paidEndpoint.test(readFileSync(join(ROOT, file), 'utf8')));

  const failed = report.trackedEnvFile || report.paidProviderDeps.length > 0
    || report.paidProviderEndpoints.length > 0
    || report.patternMatches.length > 0 || report.valueMatches.length > 0 || report.errors.length > 0;
  report.outcome = failed ? 'failed' : 'passed';
  report.findings = report.patternMatches.length + report.valueMatches.length + report.paidProviderDeps.length
    + report.paidProviderEndpoints.length + (report.trackedEnvFile ? 1 : 0) + report.errors.length;
} catch (error) {
  report.outcome = 'failed';
  report.errors.push({ file: null, error: String(error?.message ?? error) });
  report.findings = (report.findings ?? 0) + 1;
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({
  outcome: report.outcome,
  checkedFiles: report.checkedFiles,
  checkedValues: report.checkedValues,
  findings: report.findings,
  trackedEnvFile: report.trackedEnvFile,
  paidProviderDeps: report.paidProviderDeps,
  paidProviderEndpoints: report.paidProviderEndpoints.length,
  patternMatches: report.patternMatches.length,
  valueMatches: report.valueMatches.length,
  errors: report.errors.length,
}, null, 2));
if (report.outcome !== 'passed') process.exitCode = 1;
