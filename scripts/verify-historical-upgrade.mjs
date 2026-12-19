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

const PSQL_BIN = process.env.PSQL_BIN || 'psql';
const PG_DUMP_BIN = process.env.PG_DUMP_BIN || 'pg_dump';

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
        sh(`${PSQL_BIN} "${ADMIN_URL.replace(/\/[^/]+$/, `/${dbName}`)}" -v ON_ERROR_STOP=1 -f "${file}"`);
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

    // constraints/FKs exist (must not be zero/missing)
    const fkRows = (await app.query(`
      SELECT conname, conrelid::regclass::text AS table_name
      FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
      WHERE n.nspname='public' AND c.contype='f'
      ORDER BY 2,1
    `)).rows;
    const pkRows = (await app.query(`
      SELECT conname, conrelid::regclass::text AS table_name
      FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
      WHERE n.nspname='public' AND c.contype='p'
      ORDER BY 2,1
    `)).rows;
    const uniqueRows = (await app.query(`
      SELECT conname, conrelid::regclass::text AS table_name
      FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace
      WHERE n.nspname='public' AND c.contype IN ('p','u')
      ORDER BY 2,1
    `)).rows;
    const fks = fkRows.length;
    const pks = pkRows.length;
    const uniques = uniqueRows.length;
    console.log(JSON.stringify({ status: 'INFO', check: 'constraint_inventory', foreignKeys: fks, primaryKeys: pks, uniqueOrPk: uniques, sampleFks: fkRows.slice(0,5).map((r)=>r.conname), samplePks: pkRows.slice(0,5).map((r)=>r.conname) }));
    if (fks < 1) throw new Error(`CONSTRAINT_CHECK_FAILED foreignKeys=${fks}`);
    if (pks < 1) throw new Error(`CONSTRAINT_CHECK_FAILED primaryKeys=${pks}`);
    if (uniques < pks) throw new Error(`CONSTRAINT_CHECK_FAILED uniqueOrPk=${uniques} primaryKeys=${pks}`);

    // Verify role attributes (must not be superuser/bypassrls)
    const appRole = (await admin.query(`SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = $1`, [APP_USER])).rows[0];
    if (!appRole) throw new Error('APP_ROLE_MISSING');
    if (appRole.rolsuper || appRole.rolbypassrls) throw new Error(`APP_ROLE_UNSAFE super=${appRole.rolsuper} bypassrls=${appRole.rolbypassrls}`);
    console.log(JSON.stringify({ status: 'OK', check: 'app_role_attributes', rolsuper: appRole.rolsuper, rolbypassrls: appRole.rolbypassrls }));

    // Minimal privileges for the isolated temp DB only (no GRANT ALL, no bypass).
    // Needed so the non-superuser role can exercise RLS/constraint checks.
    const adminTemp = new Client({ connectionString: ADMIN_URL.replace(/\/[^/]+$/, `/${dbName}`) });
    await adminTemp.connect();
    await adminTemp.query(`GRANT USAGE ON SCHEMA public TO "${APP_USER}"`);
    await adminTemp.query(`GRANT SELECT, INSERT ON TABLE "Workspace" TO "${APP_USER}"`);
    await adminTemp.query(`GRANT SELECT, INSERT ON TABLE "KillSwitch" TO "${APP_USER}"`);

    // negative constraint test (must fail because of constraint, not privilege)
    let constraintRejected = false;
    let constraintError = '';
    try {
      await app.query(`INSERT INTO "Workspace" (id, name, slug, "createdAt", "updatedAt") VALUES ('ws_upgrade_test','Dup','ws-upgrade-test', NOW(), NOW())`);
    } catch (e) {
      constraintRejected = true;
      constraintError = String(e?.code ?? e?.message ?? e);
    }
    if (!constraintRejected) throw new Error('CONSTRAINT_NEGATIVE_TEST_FAILED');
    if (constraintError === '42501') throw new Error('CONSTRAINT_NEGATIVE_TEST_BLOCKED_BY_PRIVILEGE');
    console.log(JSON.stringify({ status: 'OK', check: 'constraints', foreignKeys: fks, primaryKeys: pks, uniqueOrPk: uniques, negativeConstraintRejected: constraintRejected, negativeConstraintError: constraintError }));

    // standalone unique constraints/indexes (beyond PKs) must exist
    const standaloneUniques = (await app.query(`
      SELECT count(*)::int as n
      FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace
      WHERE n.nspname='public' AND c.contype='u'
    `)).rows[0].n;
    const uniqueIndexes = (await app.query(`
      SELECT count(*)::int as n
      FROM pg_indexes WHERE schemaname='public' AND indexdef ILIKE '%UNIQUE%'
    `)).rows[0].n;
    if (standaloneUniques < 1 && uniqueIndexes < 1) {
      throw new Error(`UNIQUE_CONSTRAINT_CHECK_FAILED uniqueConstraints=${standaloneUniques} uniqueIndexes=${uniqueIndexes}`);
    }
    console.log(JSON.stringify({ status: 'OK', check: 'unique_constraints', standaloneUniques, uniqueIndexes }));

    // RLS actual enforcement under non-superuser on a workspace-scoped, RLS-enabled table.
    const rlsTable = 'KillSwitch';
    await adminTemp.query(`INSERT INTO "KillSwitch" (id, "workspaceId", active, reason, "createdAt", "updatedAt") VALUES ('ks_rls_test', 'ws_upgrade_test', false, 'rls-test', NOW(), NOW()) ON CONFLICT ("workspaceId") DO NOTHING`);
    await adminTemp.end();

    await app.query(`select set_config('app.current_workspace_id', 'ws_upgrade_test', false)`);
    const wsVisible = (await app.query(`SELECT count(*)::int as n FROM "KillSwitch" WHERE "workspaceId"='ws_upgrade_test'`)).rows[0].n;
    await app.query(`select set_config('app.current_workspace_id', 'ws_other', false)`);
    const wsHidden = (await app.query(`SELECT count(*)::int as n FROM "KillSwitch" WHERE "workspaceId"='ws_upgrade_test'`)).rows[0].n;
    if (!(wsVisible >= 1 && wsHidden === 0)) throw new Error(`RLS_ENFORCEMENT_FAILED table=${rlsTable} visible=${wsVisible} hidden=${wsHidden}`);
    console.log(JSON.stringify({ status: 'OK', check: 'rls_enforced_non_superuser', table: rlsTable, wsVisible, wsHidden }));
    await app.end();

    // backup/restore roundtrip
    await admin.query(`CREATE DATABASE ${restoreDb} OWNER ${APP_USER}`);
    sh(`${PG_DUMP_BIN} "${ADMIN_URL.replace(/\/[^/]+$/, `/${dbName}`)}"  > /tmp/${dbName}.sql`);
    sh(`${PSQL_BIN} "${ADMIN_URL.replace(/\/[^/]+$/, `/${restoreDb}`)}" -v ON_ERROR_STOP=1 -f /tmp/${dbName}.sql`);
    const r = new Client({ connectionString: ADMIN_URL.replace(/\/[^/]+$/, `/${restoreDb}`) });
    await r.connect();
    const restoredTables = (await r.query(`SELECT count(*)::int as n FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'`)).rows[0].n;
    const restoredSynthetic = (await r.query(`SELECT id, name, slug FROM "Workspace" WHERE id='ws_upgrade_test'`)).rows[0] ?? null;
    const restoredFks = (await r.query(`SELECT count(*)::int as n FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='public' AND c.contype='f'`)).rows[0].n;
    const restoredPks = (await r.query(`SELECT count(*)::int as n FROM pg_constraint c JOIN pg_namespace n ON n.oid=c.connamespace WHERE n.nspname='public' AND c.contype='p'`)).rows[0].n;
    const restoredRls = (await r.query(`SELECT count(*)::int as n FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND c.relrowsecurity=true`)).rows[0].n;
    if (synthetic && (!restoredSynthetic || restoredSynthetic.id !== synthetic.workspaceId)) {
      throw new Error('BACKUP_RESTORE_DATA_MISSING');
    }
    if (restoredFks < 1 || restoredPks < 1 || restoredRls < 1) {
      throw new Error(`RESTORE_INTEGRITY_FAILED fks=${restoredFks} pks=${restoredPks} rls=${restoredRls}`);
    }
    const auditSecurity = (await r.query(`
      SELECT count(*)::int AS n FROM pg_proc p
      JOIN pg_roles o ON o.oid=p.proowner
      JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE n.nspname='public' AND p.proname IN ('write_system_audit_event','read_system_audit_events')
      AND o.rolname='ugc_audit_definer' AND p.prosecdef
      AND NOT has_function_privilege('public',p.oid,'EXECUTE')
      AND has_function_privilege('ugc_os_app',p.oid,'EXECUTE')
    `)).rows[0].n;
    if (auditSecurity !== 2) throw new Error('RESTORE_AUDIT_SECURITY_FAILED');
    console.log(JSON.stringify({ status: 'OK', check: 'restored_audit_function_security', count: auditSecurity }));
    // Minimal privileges in restored temp DB for RLS verification only.
    await r.query(`GRANT USAGE ON SCHEMA public TO "${APP_USER}"`);
    await r.query(`GRANT SELECT ON TABLE "KillSwitch" TO "${APP_USER}"`);
    await r.end();

    // Verify RLS enforcement on restored DB as non-superuser login role.
    const restoreAppUrl = ADMIN_URL.replace(/\/[^/]+$/, `/${restoreDb}`).replace(/:\/\/[^:]+:[^@]+@/, `://${APP_USER}:${APP_PASS}@`);
    const rApp = new Client({ connectionString: restoreAppUrl });
    await rApp.connect();
    const restoredRole = (await rApp.query(`SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname=current_user`)).rows[0];
    if (restoredRole.rolsuper || restoredRole.rolbypassrls) throw new Error('RESTORE_APP_ROLE_NOT_SAFE');
    await rApp.query(`select set_config('app.current_workspace_id', 'ws_upgrade_test', false)`);
    const restoredVisible = (await rApp.query(`SELECT count(*)::int as n FROM "KillSwitch" WHERE "workspaceId"='ws_upgrade_test'`)).rows[0].n;
    await rApp.query(`select set_config('app.current_workspace_id', 'ws_other', false)`);
    const restoredHidden = (await rApp.query(`SELECT count(*)::int as n FROM "KillSwitch" WHERE "workspaceId"='ws_upgrade_test'`)).rows[0].n;
    await rApp.end();
    if (!(restoredVisible >= 1 && restoredHidden === 0)) {
      throw new Error(`RESTORE_RLS_ENFORCEMENT_FAILED visible=${restoredVisible} hidden=${restoredHidden}`);
    }
    console.log(JSON.stringify({ status: 'OK', check: 'backup_restore_roundtrip', restoredTables, restoredFks, restoredPks, restoredRls, restoredSyntheticPresent: Boolean(restoredSynthetic), restoredRlsVisible: restoredVisible, restoredRlsHidden: restoredHidden }));

    if (!KEEP) {
      await admin.query(`DROP DATABASE IF EXISTS ${dbName}`);
      await admin.query(`DROP DATABASE IF EXISTS ${restoreDb}`);
      fs.rmSync(`/tmp/${dbName}.sql`, { force: true });
      console.log(JSON.stringify({ status: 'OK', check: 'temp_db_cleanup', dbName, restoreDb, dumpRemoved: !fs.existsSync(`/tmp/${dbName}.sql`) }));
    } else {
      console.log(JSON.stringify({ status: 'OK', check: 'temp_db_kept', dbName, restoreDb }));
    }
    console.log(JSON.stringify({ status: 'OK', check: 'complete' }));
  } catch (e) {
    // Best-effort cleanup on failure (isolated temp DBs only).
    if (!KEEP) {
      try { await admin.query(`DROP DATABASE IF EXISTS ${dbName}`); } catch {}
      try { await admin.query(`DROP DATABASE IF EXISTS ${restoreDb}`); } catch {}
      try { fs.rmSync(`/tmp/${dbName}.sql`, { force: true }); } catch {}
      console.log(JSON.stringify({ status: 'INFO', check: 'temp_db_cleanup_after_failure', dbName, restoreDb, dumpRemoved: !fs.existsSync(`/tmp/${dbName}.sql`) }));
    }
    throw e;
  } finally {
    await admin.end();
  }
}

main().catch((e) => {
  console.log(JSON.stringify({ status: 'FAIL', message: String(e.message || e).slice(0, 500) }));
  process.exit(1);
});
