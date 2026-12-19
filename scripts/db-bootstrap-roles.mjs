/**
 * S04-04: idempotent role bootstrap for migration 20261214140000_auditevent_rls.
 * Run ONCE per database cluster by a DB admin (the migration role), BEFORE
 * `prisma migrate deploy`. Creates/checks the two restricted roles the
 * AuditEvent RLS migration requires:
 *  - ugc_audit_definer: NOLOGIN, NOSUPERUSER, NOBYPASSRLS (function owner only)
 *  - ugc_os_app:        LOGIN,  NOSUPERUSER, NOBYPASSRLS, no member of definer
 * Fails loudly (exit 1) if a role exists with unsafe attributes. Never grants
 * BYPASSRLS/superuser, never touches application data, prints no secrets.
 * Usage: DATABASE_URL=<admin-url> node scripts/db-bootstrap-roles.mjs
 */
import { spawnSync } from 'node:child_process';

const url = process.env.DATABASE_URL;
if (!url) { console.error('DATABASE_URL (admin connection) required'); process.exit(2); }

function psql(sql) {
  const r = spawnSync('psql', [url, '-v', 'ON_ERROR_STOP=1', '-tAc', sql], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(String(r.stderr || 'psql failed').slice(0, 500));
  return r.stdout.trim();
}

const BOOTSTRAP = `
DO $boot$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ugc_audit_definer') THEN
    CREATE ROLE ugc_audit_definer NOLOGIN NOSUPERUSER NOBYPASSRLS;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ugc_os_app') THEN
    CREATE ROLE ugc_os_app LOGIN NOSUPERUSER NOBYPASSRLS;
  END IF;
END $boot$;
`;

function checkRole(name, mustLogin) {
  const row = psql(
    `SELECT rolcanlogin, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = '${name}'`,
  );
  if (!row) throw new Error(`role ${name} missing after bootstrap`);
  const [canLogin, superuser, bypass] = row.split('|');
  const expectLogin = mustLogin ? 't' : 'f';
  if (canLogin !== expectLogin || superuser !== 'f' || bypass !== 'f') {
    throw new Error(
      `role ${name} has unsafe attributes (login=${canLogin} super=${superuser} bypassrls=${bypass}); refusing to continue`,
    );
  }
  return { canLogin: canLogin === 't', superuser: false, bypassrls: false };
}

psql(BOOTSTRAP);
const definer = checkRole('ugc_audit_definer', false);
const app = checkRole('ugc_os_app', true);
const inherits = psql(`SELECT pg_has_role('ugc_os_app', 'ugc_audit_definer', 'MEMBER')`);
if (inherits === 't') throw new Error('ugc_os_app must not be a member of ugc_audit_definer');
console.log(JSON.stringify({ outcome: 'bootstrapped', ugc_audit_definer: definer, ugc_os_app: app, appInheritsDefiner: false }));
