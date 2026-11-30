/**
 * K.5 isolated restore drill with measured RPO/RTO bounds.
 *
 * Uses a disposable PostgreSQL cluster. No production database is touched.
 * Measures backup and restore duration on a schema with all current migrations
 * and verifies persistence after an abrupt cluster restart.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const base = process.env.K5_DRILL_DIR || '/tmp/opencode/k5-drill';
const bin = '/usr/lib/postgresql/17/bin';
const port = Number(process.env.K5_DRILL_PORT || 39781);
const socket = join(base, 'sock');
const pgdata = join(base, 'pgdata');
const db = 'k5_drill';
const report = { startedAt: new Date().toISOString(), checks: [], timingsMs: {} };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function run(command, args) {
  const r = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  if (r.status !== 0) throw new Error(`${command} failed: ${(r.stderr || r.stdout || '').slice(-600)}`);
  return r.stdout;
}
function psql(database, sql) {
  return run(`${bin}/psql`, ['-h', '127.0.0.1', '-p', String(port), '-U', 'postgres', '-d', database, '-v', 'ON_ERROR_STOP=1', '-tAc', sql]).trim();
}
function check(name, ok, detail) {
  report.checks.push({ name, ok, detail });
  if (!ok) throw new Error(`K5_DRILL_FAILED: ${name}`);
}

try {
  mkdirSync(socket, { recursive: true });
  if (!existsSync(join(pgdata, 'PG_VERSION'))) run(`${bin}/initdb`, ['-D', pgdata, '-U', 'postgres', '-A', 'trust', '--no-instructions']);
  try {
    run(`${bin}/pg_ctl`, ['-D', pgdata, 'status']);
    run(`${bin}/pg_ctl`, ['-D', pgdata, 'stop', '-m', 'fast']);
  } catch { /* cluster was not running */ }
  run(`${bin}/pg_ctl`, ['-D', pgdata, '-l', join(base, 'postgres.log'), '-o', `-p ${port} -h 127.0.0.1 -k ${socket}`, 'start']);
  for (const name of ['k5_restore', db]) {
    try { psql('postgres', `DROP DATABASE IF EXISTS ${name} WITH (FORCE)`); } catch { /* none */ }
    psql('postgres', `CREATE DATABASE ${name}`);
  }
  const migrations = readdirSync(join(root, 'prisma', 'migrations')).filter((name) => /^\d/.test(name)).sort();
  for (const name of migrations) {
    const file = join(root, 'prisma', 'migrations', name, 'migration.sql');
    if (existsSync(file)) psql(db, readFileSync(file, 'utf8'));
  }
  check('all_migrations_applied', migrations.length >= 45, `${migrations.length} migrations`);

  psql(db, `INSERT INTO "Workspace" (id,name,slug,"updatedAt") VALUES ('k5-ws','K5','k5',now())`);
  psql(db, `INSERT INTO "Incident" (id,"workspaceId",title,severity,"detectedAt","updatedAt") VALUES ('k5-inc','k5-ws','drill','warning',now(),now())`);
  const before = psql(db, 'select count(*) from "Workspace"');
  check('seed_rows', before === '1', `workspaces=${before}`);

  // A continuous writer makes the snapshot boundary observable. The last row
  // in the restored copy is the actual recovery point of this drill; it is not
  // a claim about the operational backup cadence. Create it before counting
  // tables so source and restore are compared on the same schema.
  psql(db, `CREATE TABLE IF NOT EXISTS "K5RpoProbe" (id bigserial primary key, at timestamptz not null default clock_timestamp())`);
  const sourceTables = psql(db, `select count(*) from information_schema.tables where table_schema='public' and table_type='BASE TABLE'`);
  check('source_schema_tables', Number(sourceTables) > 0, `tables=${sourceTables}`);
  const writer = spawn(`${bin}/psql`, [
    '-h', '127.0.0.1', '-p', String(port), '-U', 'postgres', '-d', db, '-v', 'ON_ERROR_STOP=1',
  ], { stdio: ['pipe', 'ignore', 'pipe'] });
  let writerError = '';
  writer.stderr.on('data', (chunk) => { writerError += chunk.toString(); });
  // Separate statements autocommit one row at a time; a single DO block would
  // commit only after the loop and would be invisible to the pg_dump snapshot.
  let probeSql = '';
  for (let i = 0; i < 1000; i += 1) probeSql += `INSERT INTO "K5RpoProbe" DEFAULT VALUES; SELECT pg_sleep(0.005);\n`;
  writer.stdin.write(probeSql);
  writer.stdin.end();
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (Number(psql(db, 'select count(*) from "K5RpoProbe"')) > 0) break;
    await sleep(50);
  }
  check('rpo_probe_writer_started', Number(psql(db, 'select count(*) from "K5RpoProbe"')) > 0, 'writer committed at least one row');

  const backupStartedAt = new Date();
  const backupStartedMs = Date.now();
  const dump = join(base, 'k5.dump');
  run(`${bin}/pg_dump`, ['-Fc', '-h', '127.0.0.1', '-p', String(port), '-U', 'postgres', '-d', db, '-f', dump]);
  const backupFinishedAt = new Date();
  report.timingsMs.backup = Date.now() - backupStartedMs;

  writer.kill('SIGTERM');
  await Promise.race([
    new Promise((resolve) => writer.once('close', resolve)),
    sleep(1000),
  ]);
  if (writerError.trim()) report.writerError = writerError.trim().slice(-500);

  const restoreStartedMs = Date.now();
  run(`${bin}/pg_restore`, ['-h', '127.0.0.1', '-p', String(port), '-U', 'postgres', '-d', 'k5_restore', '--no-owner', '--no-privileges', '--exit-on-error', dump]);
  report.timingsMs.restore = Date.now() - restoreStartedMs;
  const verificationStartedMs = Date.now();
  const restored = psql('k5_restore', 'select count(*) from "Workspace"');
  check('restore_rows', restored === '1', `workspaces=${restored}`);
  const restoredIncident = psql('k5_restore', 'select count(*) from "Incident"');
  check('restore_new_tables', restoredIncident === '1', `incidents=${restoredIncident}`);
  const restoredTables = psql('k5_restore', `select count(*) from information_schema.tables where table_schema='public' and table_type='BASE TABLE'`);
  check('restore_schema_tables', restoredTables === sourceTables, `source=${sourceTables} restored=${restoredTables}`);
  const probeRows = psql('k5_restore', 'select count(*) from "K5RpoProbe"');
  check('rpo_probe_rows_restored', Number(probeRows) > 0, `probeRows=${probeRows}`);
  const maxIncludedRaw = psql('k5_restore', `select coalesce(to_char(max("at") at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'), '') from "K5RpoProbe"`);
  const maxIncludedAt = maxIncludedRaw ? new Date(maxIncludedRaw) : null;
  const snapshotLagMs = maxIncludedAt && Number.isFinite(maxIncludedAt.getTime())
    ? Math.max(0, backupFinishedAt.getTime() - maxIncludedAt.getTime())
    : null;
  check(
    'rpo_snapshot_lag_within_backup_duration',
    snapshotLagMs !== null && snapshotLagMs <= report.timingsMs.backup + 1_000,
    `snapshotLagMs=${snapshotLagMs} backupMs=${report.timingsMs.backup}`,
  );

  // Abrupt stop/start to prove durable state after process loss. Both the
  // source and the restored copy must survive; the latter is the actual
  // disaster-recovery artifact.
  run(`${bin}/pg_ctl`, ['-D', pgdata, 'stop', '-m', 'immediate']);
  run(`${bin}/pg_ctl`, ['-D', pgdata, '-l', join(base, 'postgres.log'), '-o', `-p ${port} -h 127.0.0.1 -k ${socket}`, 'start']);
  const afterRestart = psql(db, 'select count(*) from "Workspace"');
  check('source_persistence_after_abrupt_restart', afterRestart === '1', `workspaces=${afterRestart}`);
  const restoredAfterRestart = psql('k5_restore', 'select count(*) from "Workspace"');
  check('restored_persistence_after_abrupt_restart', restoredAfterRestart === '1', `workspaces=${restoredAfterRestart}`);
  const restoredIncidentAfterRestart = psql('k5_restore', 'select count(*) from "Incident"');
  check('restored_incident_after_abrupt_restart', restoredIncidentAfterRestart === '1', `incidents=${restoredIncidentAfterRestart}`);
  report.timingsMs.verification = Date.now() - verificationStartedMs;
  const drillRestoreAndVerifyMs = Date.now() - restoreStartedMs;

  report.rpo = {
    operational: 'NOT_MEASURED',
    measure: 'last commit included in the single pg_dump snapshot',
    snapshotLagMs,
    snapshotLagSeconds: snapshotLagMs === null ? null : Number((snapshotLagMs / 1000).toFixed(3)),
    worstCaseSnapshotLagBoundMs: report.timingsMs.backup,
    lastIncludedCommitAt: maxIncludedAt && Number.isFinite(maxIncludedAt.getTime()) ? maxIncludedAt.toISOString() : null,
    backupStartedAt: backupStartedAt.toISOString(),
    backupFinishedAt: backupFinishedAt.toISOString(),
    note: 'Drill-local snapshot lag only. It is NOT an operational RPO: backup cadence, WAL/PITR, off-host storage and real failure timing are not configured or measured here.',
  };
  report.rto = {
    operational: 'NOT_MEASURED',
    drillRestoreAndVerifyMs,
    drillRestoreAndVerifySeconds: Number((drillRestoreAndVerifyMs / 1000).toFixed(3)),
    restoreMs: report.timingsMs.restore,
    verificationMs: report.timingsMs.verification,
    note: 'Drill-local restore+verification in an already provisioned disposable cluster. It is NOT an operational RTO: provisioning, DNS, app startup, traffic drain and real data volume are excluded.',
  };
  report.outcome = 'passed';
} catch (error) {
  report.outcome = 'failed';
  report.error = String(error?.message ?? error);
  process.exitCode = 1;
} finally {
  try { run(`${bin}/pg_ctl`, ['-D', pgdata, 'stop', '-m', 'fast']); } catch { /* already stopped */ }
  report.finishedAt = new Date().toISOString();
  const dir = join(root, 'docs', 'testing', 'evidence', 'phase-k');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'restore-drill.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ outcome: report.outcome, checks: report.checks, timingsMs: report.timingsMs, rpo: report.rpo, rto: report.rto, error: report.error }, null, 2));
}
