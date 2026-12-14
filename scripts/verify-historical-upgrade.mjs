#!/usr/bin/env node
/**
 * Package 02: isolated historical/upgrade DB fixture.
 * - creates temp PostgreSQL DB (requires admin connection)
 * - verifies known restored migration checksums
 * - applies migrations in order (or up to cutoff, then remaining) on temp DB
 * - checks RLS/role/constraints basics and backup/restore roundtrip
 * - drops temp DBs
 *
 * No production DB use. No secrets printed.
 */
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { Client } from 'pg';

const ROOT = process.cwd();
const ADMIN_URL = process.env.PG_ADMIN_URL || 'postgresql://postgres:postgres@127.0.0.1:5432/postgres';
const APP_USER = process.env.PG_APP_USER || 'ugc_os_app';
const APP_PASS = process.env.PG_APP_PASS || 'ugc_os_app';
const CUTOFF = process.env.MIGRATION_CUTOFF || ''; // optional: apply migrations <= cutoff, then rest
const KEEP = process.env.KEEP_TEMP_DB === '1';

const KNOWN_CHECKSUMS = {
  '20261128020000_phase_j_runtime': '135a400aef62c8a42ca8bdde0bd6e1b069787225917eb870a478d197654fcf78',
  '20261204000000_studio_projects': 'e19a0ca02acbb12b2c9e42d316ef6013e4bfae4e5ae31e27eef1d1105b02142c',
};

function sha256(file) {
  return createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function sh(cmd, env = {}) {
  return execSync(cmd, { stdio: 'pipe', encoding: 'utf8', env: { ...process.env, ...env } });
}

function migrations() {
  const dir = path.join(ROOT, 'prisma/migrations');
  return fs.readdirSync(dir).filter((n) => fs.existsSync(path.join(dir, n, 'migration.sql'))).sort();
}

async function main() {
  // checksum verification (always possible)
  for (const [name, expected] of Object.entries(KNOWN_CHECKSUMS)) {
    const file = path.join(ROOT, 'prisma/migrations', name, 'migration.sql');
    if (!fs.existsSync(file)) {
      console.log(JSON.stringify({ status: 'BLOCKED', reason: 'MISSING_MIGRATION_FILE', name }));
      process.exit(2);
    }
    const actual = sha256(file);
    if (actual !== expected) {
      console.log(JSON.stringify({ status: 'FAIL', reason: 'CHECKSUM_MISMATCH', name, expected, actual }));
      process.exit(1);
    }
  }
  console.log(JSON.stringify({ status: 'OK', check: 'known_migration_checksums', count: Object.keys(KNOWN_CHECKSUMS).length }));

  let admin;
  try {
    admin = new Client({ connectionString: ADMIN_URL });
    await admin.connect();
  } catch (e) {
    console.log(JSON.stringify({ status: 'BLOCKED', reason: 'NO_ADMIN_DB_CONNECTION', message: String(e.message || e).slice(0, 200) }));
    process.exit(3);
  }

  const suffix = Date.now().toString(36).slice(-6);
  const dbName = `ugc_upgrade_${suffix}`;
  const restoreDb = `ugc_restore_${suffix}`;
  const appUrl = ADMIN_URL.replace(/\/[^/]+$/, `/${dbName}`).replace(/:\/\/[^:]+:[^@]+@/, `://${APP_USER}:${APP_PASS}@`);

  try {
    await admin.query(`DROP DATABASE IF EXISTS ${dbName}`);
    await admin.query(`DROP DATABASE IF EXISTS ${restoreDb}`);
    await admin.query(`CREATE DATABASE ${dbName} OWNER ${APP_USER}`);
    console.log(JSON.stringify({ status: 'OK', check: 'temp_db_created', dbName }));

    // apply migrations
    const all = migrations();
    const toApply = CUTOFF ? all.filter((m) => m <= CUTOFF) : all;
    const remaining = CUTOFF ? all.filter((m) => m > CUTOFF) : [];
    const applyList = (list) => {
      for (const m of list) {
        const file = path.join(ROOT, 'prisma/migrations', m, 'migration.sql');
        sh(`psql "${ADMIN_URL.replace(/\/[^/]+$/, `/${dbName}`)}" -v ON_ERROR_STOP=1 -f "${file}"`);
      }
    };
    applyList(toApply);
    console.log(JSON.stringify({ status: 'OK', check: 'migrations_applied', applied: toApply.length, cutoff: CUTOFF || null, historicalCutoffApplied: Boolean(CUTOFF) }));

    let synthetic = null;
    if (remaining.length) {
      // synthetic data BEFORE remaining migrations (historical upgrade proof)
      const c = new Client({ connectionString: ADMIN_URL.replace(/\/[^/]+$/, `/${dbName}`) });
      await c.connect();
      await c.query(`INSERT INTO "Workspace" (id, name, slug, "createdAt", "updatedAt") VALUES ('ws_upgrade_test','Upgrade Test','ws-upgrade-test', NOW(), NOW()) ON CONFLICT DO NOTHING`);
      const before = (await c.query(`SELECT id, name, slug, "updatedAt" FROM "Workspace" WHERE id='ws_upgrade_test'`)).rows[0];
      synthetic = { workspaceId: before.id, name: before.name, slug: before.slug };
      await c.end();
      console.log(JSON.stringify({ status: 'OK', check: 'synthetic_data_inserted_before_remaining', remaining: remaining.length, synthetic }));

      applyList(remaining);
      console.log(JSON.stringify({ status: 'OK', check: 'remaining_migrations_applied', remaining: remaining.length }));

      const c2 = new Client({ connectionString: ADMIN_URL.replace(/\/[^/]+$/, `/${dbName}`) });
      await c2.connect();
      const after = (await c2.query(`SELECT id, name, slug FROM "Workspace" WHERE id='ws_upgrade_test'`)).rows[0];
      if (!after || after.id !== synthetic.workspaceId || after.name !== synthetic.name || after.slug !== synthetic.slug) {
        throw new Error('DATA_NOT_PRESERVED_AFTER_UPGRADE');
      }
      await c2.end();
      console.log(JSON.stringify({ status: 'OK', check: 'data_preserved_after_upgrade', synthetic }));
    } else {
      console.log(JSON.stringify({ status: 'OK', check: 'no_remaining_migrations_after_cutoff', note: 'fresh-apply proof only; not a historical cutoff upgrade' }));
    }

    // basic integrity checks as app (non-superuser)
    const app = new Client({ connectionString: appUrl });
    await app.connect();
    const role = (await app.query(`SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname=current_user`)).rows[0];
    console.log(JSON.stringify({ status: 'OK', check: 'app_role', rolsuper: role.rolsuper, rolbypassrls: role.rolbypassrls }));
    if (role.rolsuper || role.rolbypassrls) throw new Error('APP_ROLE_NOT_SAFE');

    // RLS presence
    const rls = (await app.query(`SELECT relname, relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND c.relrowsecurity=true`)).rows;
    console.log(JSON.stringify({ status: 'OK', check: 'rls_enabled_tables', count: rls.length }));

    // constraints/FKs exist
    const fks = (await app.query(`SELECT count(*)::int as n FROM information_schema.table_constraints WHERE constraint_type='FOREIGN KEY' AND table_schema='public'`)).rows[0].n;
    const uniques = (await app.query(`SELECT count(*)::int as n FROM information_schema.table_constraints WHERE constraint_type IN ('UNIQUE','PRIMARY KEY') AND table_schema='public'`)).rows[0].n;
    console.log(JSON.stringify({ status: 'OK', check: 'constraints', foreignKeys: fks, uniqueOrPk: uniques }));
    await app.end();

    // backup/restore roundtrip
    await admin.query(`CREATE DATABASE ${restoreDb} OWNER ${APP_USER}`);
    sh(`pg_dump "${ADMIN_URL.replace(/\/[^/]+$/, `/${dbName}`)}" --no-owner --no-privileges > /tmp/${dbName}.sql`);
    sh(`psql "${ADMIN_URL.replace(/\/[^/]+$/, `/${restoreDb}`)}" -v ON_ERROR_STOP=1 -f /tmp/${dbName}.sql`);
    const r = new Client({ connectionString: ADMIN_URL.replace(/\/[^/]+$/, `/${restoreDb}`) });
    await r.connect();
    const restoredTables = (await r.query(`SELECT count(*)::int as n FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'`)).rows[0].n;
    const restoredSynthetic = (await r.query(`SELECT id, name, slug FROM "Workspace" WHERE id='ws_upgrade_test'`)).rows[0] ?? null;
    await r.end();
    if (synthetic && (!restoredSynthetic || restoredSynthetic.id !== synthetic.workspaceId)) {
      throw new Error('BACKUP_RESTORE_DATA_MISSING');
    }
    console.log(JSON.stringify({ status: 'OK', check: 'backup_restore_roundtrip', restoredTables, restoredSyntheticPresent: Boolean(restoredSynthetic) }));

    if (!KEEP) {
      await admin.query(`DROP DATABASE IF EXISTS ${dbName}`);
      await admin.query(`DROP DATABASE IF EXISTS ${restoreDb}`);
      fs.rmSync(`/tmp/${dbName}.sql`, { force: true });
    }
    console.log(JSON.stringify({ status: 'OK', check: 'complete' }));
  } finally {
    await admin.end();
  }
}

main().catch((e) => {
  console.log(JSON.stringify({ status: 'FAIL', message: String(e.message || e).slice(0, 500) }));
  process.exit(1);
});
