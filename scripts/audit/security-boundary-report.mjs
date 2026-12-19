#!/usr/bin/env node
/**
 * UI/API contract security boundary report (Phase B, MT-047 / AUDIT-B-007 security scope).
 *
 * Static, read-only analysis of the backend route table produced by the D01
 * wiring matrix extractor:
 *  - classifies every route as workspace-authenticated, session-only or public
 *  - requires an explicit, justified allowlist entry for every public /api route
 *  - reports role guards (operator/owner), STOP guards, kill-switch use,
 *    approval signals, workspace transactions, rate limits and audit signals
 *  - reports mutating routes that are neither authenticated nor allowlisted
 *
 * Writes:
 *  docs/completion/master-a-t/MASTER_SECURITY_BOUNDARY_REPORT.json
 *  docs/completion/master-a-t/MASTER_SECURITY_BOUNDARY_REPORT.md
 *
 * Exit codes:
 *  0 = no unjustified public route, no unauthenticated mutation
 *  1 = critical boundary finding (unjustified public route / unauthenticated mutation)
 *
 * The report is a static contract check. It proves which guards a handler
 * *calls*; it does not prove runtime behaviour. Runtime proofs live in
 * tests/integration.test.ts, tests/stop-*.test.ts and tests/workspace-isolation.test.ts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractRoutes } from './d01-wiring-matrix.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = (p) => fs.readFileSync(path.join(repoRoot, p), 'utf8');

/**
 * Public routes are routes without a session and without a workspace guard.
 * Every entry needs a concrete security control, not just an intention.
 */
const PUBLIC_API_ALLOWLIST = [
  {
    method: 'POST',
    path: '/api/auth/signup',
    control: 'Rate limit 10/min; creates the first user/workspace; no workspace context can exist before signup.',
  },
  {
    method: 'POST',
    path: '/api/auth/login',
    control: 'Rate limit 10/min; credential check only, session cookie is issued on success.',
  },
  {
    method: 'POST',
    path: '/api/auth/forgot',
    control: 'Rate limit 3/min; no account existence disclosure; token delivery is side-effect only.',
  },
  {
    method: 'POST',
    path: '/api/auth/reset',
    control: 'Rate limit 5/min; single-use reset token required; invalidates sessions on success.',
  },
  {
    method: 'POST',
    path: '/api/affiliate/webhooks/:provider',
    control: 'HMAC signature + timestamp verification over the raw body, per-provider secret from env (503 when unset), 256 KiB body cap, rate limit 60/min, rejection is audited.',
  },
  {
    method: 'GET',
    path: '/api/affiliate/links/:token/click',
    control: 'Public affiliate click redirect by design: workspace + token are format-validated, the link must exist and be active inside a workspace RLS transaction, only click rows are written; global rate limit 100/min.',
  },
];

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const routes = extractRoutes(read('src/index.ts'));
const apiRoutes = routes.filter((r) => r.path.startsWith('/api/'));

const publicApi = apiRoutes.filter((r) => !r.auth && !r.sessionAuth);
const sessionOnly = apiRoutes.filter((r) => !r.auth && r.sessionAuth);
const workspaceScoped = apiRoutes.filter((r) => r.auth);
const mutations = apiRoutes.filter((r) => MUTATING_METHODS.has(r.method));

const allowKey = (r) => `${r.method} ${r.path}`;
const allowlistKeys = new Set(PUBLIC_API_ALLOWLIST.map((e) => `${e.method} ${e.path}`));

const critical = {
  /** Public routes that nobody justified in PUBLIC_API_ALLOWLIST. */
  unjustifiedPublicRoutes: publicApi.filter((r) => !allowlistKeys.has(allowKey(r))).map(allowKey),
  /** Mutating routes without session and without workspace guard (allowlisted public writes are listed separately). */
  unauthenticatedMutations: mutations
    .filter((r) => !r.auth && !r.sessionAuth && !allowlistKeys.has(allowKey(r)))
    .map(allowKey),
};

const informational = {
  /** Allowlist entries that no longer exist in the route table (stale justification). */
  allowlistWithoutRoute: [...allowlistKeys].filter((k) => !apiRoutes.some((r) => allowKey(r) === k)),
  /** Public writes: intentional but always worth a second look. */
  allowlistedPublicMutations: publicApi
    .filter((r) => MUTATING_METHODS.has(r.method) && allowlistKeys.has(allowKey(r)))
    .map(allowKey),
  /** Mutating routes without a STOP guard: STOP is enforced by the domain modules of these flows. */
  mutationsWithoutStopGuard: mutations.filter((r) => !r.stopGuard).map(allowKey),
  /** Mutating routes that do not open a workspace RLS transaction (may use a dedicated service). */
  mutationsWithoutWorkspaceTx: mutations.filter((r) => !r.workspaceTx).map(allowKey),
};

const counts = {
  routes: routes.length,
  apiRoutes: apiRoutes.length,
  workspaceScoped: workspaceScoped.length,
  sessionOnly: sessionOnly.length,
  publicApi: publicApi.length,
  mutations: mutations.length,
  mutationsWithStopGuard: mutations.filter((r) => r.stopGuard).length,
  mutationsWithKillSwitch: mutations.filter((r) => r.killSwitch).length,
  mutationsWithApprovalSignal: mutations.filter((r) => r.approval).length,
  mutationsWithWorkspaceTx: mutations.filter((r) => r.workspaceTx).length,
  mutationsWithAuditCall: mutations.filter((r) => r.audit).length,
  mutationsWithRateLimit: mutations.filter((r) => r.rateLimit).length,
  operatorRoleGuarded: apiRoutes.filter((r) => r.operatorRole).length,
  ownerRoleGuarded: apiRoutes.filter((r) => r.ownerRole).length,
};

const ownerRoleRoutes = apiRoutes.filter((r) => r.ownerRole).map(allowKey);
const criticalCount = Object.values(critical).reduce((sum, list) => sum + list.length, 0);

const md = [];
md.push('# MASTER Security Boundary Report — UI/API contract (Phase B, MT-047)');
md.push('');
md.push(`Generated: ${new Date().toISOString()}`);
md.push('');
md.push('Static contract proof of the backend route table (`src/index.ts`). Regenerate with:');
md.push('');
md.push('```bash');
md.push('node scripts/audit/security-boundary-report.mjs');
md.push('```');
md.push('');
md.push('## Summary');
md.push('');
md.push('| Metric | Value |');
md.push('|---|---|');
for (const [k, v] of Object.entries(counts)) md.push(`| ${k} | ${v} |`);
md.push(`| critical findings | ${criticalCount} |`);
md.push('');
md.push('## Public API surface (no session, no workspace guard)');
md.push('');
md.push('| Method | Path | Line | Allowlisted | Control |');
md.push('|---|---|---|---|---|');
for (const r of publicApi) {
  const entry = PUBLIC_API_ALLOWLIST.find((e) => `${e.method} ${e.path}` === allowKey(r));
  md.push(`| ${r.method} | ${r.path} | ${r.line} | ${entry ? 'yes' : '**NO**'} | ${entry ? entry.control.replace(/\|/g, '/') : '—'} |`);
}
md.push('');
md.push('## Session-only routes (session cookie, no workspace membership)');
md.push('');
for (const r of sessionOnly) md.push(`- \`${r.method} ${r.path}\` (line ${r.line})`);
md.push('');
md.push('## Role-guarded routes');
md.push('');
md.push(`- \`requireOperatorRole\` (OWNER/ADMIN): ${counts.operatorRoleGuarded} routes`);
md.push(`- \`requireOwnerRole\` (OWNER only): ${counts.ownerRoleGuarded} routes`);
for (const r of ownerRoleRoutes) md.push(`  - \`${r}\``);
md.push('');
md.push('## Mutating routes and their guards');
md.push('');
md.push('| Guard signal | Mutating routes |');
md.push('|---|---|');
md.push(`| total | ${counts.mutations} |`);
md.push(`| STOP guard call | ${counts.mutationsWithStopGuard} |`);
md.push(`| kill-switch read | ${counts.mutationsWithKillSwitch} |`);
md.push(`| approval signal | ${counts.mutationsWithApprovalSignal} |`);
md.push(`| workspace transaction | ${counts.mutationsWithWorkspaceTx} |`);
md.push(`| explicit audit call | ${counts.mutationsWithAuditCall} |`);
md.push(`| route-level rate limit | ${counts.mutationsWithRateLimit} |`);
md.push('');
md.push('Every `/api` mutation additionally runs through the request-boundary audit hook');
md.push('(`onResponse`, AUDIT-B-010) once it is authenticated, so "explicit audit call" is a');
md.push('lower bound for domain-specific events, not the total audit coverage.');
md.push('');
md.push('## Critical findings');
md.push('');
for (const [key, list] of Object.entries(critical)) {
  md.push(`- **${key}** (${list.length})${list.length ? ': ' + list.map((x) => `\`${x}\``).join(', ') : ''}`);
}
md.push('');
md.push('## Informational');
md.push('');
for (const [key, list] of Object.entries(informational)) {
  md.push(`- **${key}** (${list.length})${list.length ? ': ' + list.slice(0, 200).map((x) => `\`${x}\``).join(', ') : ''}`);
}
md.push('');
md.push('## Limitations');
md.push('');
md.push('- Static call detection only: a handler that calls `requireAuthWorkspace` is counted as');
md.push('  guarded; runtime rejection paths are proven by `tests/integration.test.ts`,');
md.push('  `tests/workspace-isolation.test.ts` and the `tests/stop-*.test.ts` suite.');
md.push('- `requireOperatorRole`/`requireOwnerRole` are detected per route body; a guard call in a');
md.push('  shared helper outside the route body would not be attributed to the route.');
md.push('');

const report = {
  generatedAt: new Date().toISOString(),
  ok: criticalCount === 0,
  counts,
  critical,
  informational,
  publicApi: publicApi.map((r) => ({ method: r.method, path: r.path, line: r.line, allowlisted: allowlistKeys.has(allowKey(r)) })),
  sessionOnly: sessionOnly.map((r) => ({ method: r.method, path: r.path, line: r.line })),
  ownerRoleRoutes,
  allowlist: PUBLIC_API_ALLOWLIST,
  written: [
    'docs/completion/master-a-t/MASTER_SECURITY_BOUNDARY_REPORT.json',
    'docs/completion/master-a-t/MASTER_SECURITY_BOUNDARY_REPORT.md',
  ],
};

const outDir = path.join(repoRoot, 'docs/completion/master-a-t');
const outJson = path.join(outDir, 'MASTER_SECURITY_BOUNDARY_REPORT.json');
const outMd = path.join(outDir, 'MASTER_SECURITY_BOUNDARY_REPORT.md');

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(outJson, JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(outMd, md.join('\n'));
  console.log(JSON.stringify({ ok: report.ok, counts, critical }, null, 2));
  process.exit(criticalCount === 0 ? 0 : 1);
}

export { report, counts, critical, informational, PUBLIC_API_ALLOWLIST, md as markdown };
