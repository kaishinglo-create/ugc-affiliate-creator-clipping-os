/**
 * K.1 read-only RLS audit: verify every workspace-scoped table has RLS enabled,
 * FORCE RLS and the tenant policy. Prints no secrets and changes no data.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

function q(sql) {
  const r = spawnSync('psql', [process.env.DATABASE_URL, '-tAc', sql], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(String(r.stderr || 'psql failed').slice(0, 500));
  return r.stdout.trim();
}

const columns = q("select table_name from information_schema.columns where column_name='workspaceId' and table_schema='public' group by table_name order by 1").split('\n').filter(Boolean);
const RLS_EXCEPTIONS = {
  AuditEvent: 'Global control-plane audit writes via writeAuditEvent(prisma) without workspace context; FORCE RLS would break them.',
  Membership: 'Authentication resolves memberships before a workspace context exists.',
  AgentRun: 'Control-plane agent run state is read outside a workspace transaction.',
  Incident: 'Phase-12 control-plane incident rows are read by global watchdog/monitor paths.',
};
const report = {
  at: new Date().toISOString(),
  role: q('select current_user'),
  superuser: q('select rolsuper from pg_roles where rolname=current_user') === 't',
  bypassrls: q('select rolbypassrls from pg_roles where rolname=current_user') === 't',
  workspaceTables: columns.length,
  tables: [],
  issues: [],
  exceptions: [],
};
for (const table of columns) {
  const enabled = q(`select relrowsecurity from pg_class where relname='${table}' and relnamespace='public'::regnamespace`) === 't';
  const forced = q(`select relforcerowsecurity from pg_class where relname='${table}' and relnamespace='public'::regnamespace`) === 't';
  const policy = Number(q(`select count(*) from pg_policies where schemaname='public' and tablename='${table}'`)) > 0;
  const exception = RLS_EXCEPTIONS[table] ?? null;
  const entry = { table, rls: enabled, force: forced, policy, exception };
  report.tables.push(entry);
  if (!enabled || !forced || !policy) {
    if (exception) report.exceptions.push({ table, reason: exception });
    else report.issues.push(table);
  }
}
report.outcome = report.issues.length === 0 ? 'passed' : 'failed';
mkdirSync('docs/testing/evidence/phase-k', { recursive: true });
writeFileSync('docs/testing/evidence/phase-k/rls-audit.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify({ outcome: report.outcome, role: report.role, superuser: report.superuser, bypassrls: report.bypassrls, workspaceTables: report.workspaceTables, issues: report.issues }, null, 2));
if (report.outcome !== 'passed') process.exitCode = 1;
