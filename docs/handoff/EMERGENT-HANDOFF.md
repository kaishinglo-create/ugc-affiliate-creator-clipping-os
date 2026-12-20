# EMERGENT HANDOFF (UGC-EMERGENT-CANONICAL-HANDOFF-001)

Date (UTC): 2026-12-20
Status: **HANDOFF_BLOCKED** (GitHub canonical baseline not published; owner push approval required)
STOP: ACTIVE | FREE ONLY | LOCAL FIRST | FAIL CLOSED | PROJECT ISOLATION

## 1) Canonical baseline (verified)

- Worktree: `/home/kaishinglo/ugc-worktrees/ugc-final-canonical-001`
- Branch: `integration/ugc-final-canonical-001`
- HEAD: `1d08ed02d82f167b9fc089d4860fbc96182a865c`
- origin/main: `6611ffebf4bc9c5ada0a9dcc2fd61f5333296f12` (merge #177)
- Ahead/behind: `ahead 3, behind 0` (clean worktree)
- Reference `69fa5f8` is in history but is **not** HEAD (HEAD is newer: 1d08ed0).
- Merge #179: **not found** in verified local/origin refs.

See `docs/handoff/CANONICAL-BASELINE.md`.

## 2) What this handoff contains (scope)

Local canonical FINAL 4.0 state for UGC OS, including:
- FINAL 4.0 roadmap/docs (`docs/roadmap/*`, `README.md`)
- FINAL-01 closure evidence (`audit/final-01/*`)
- Media reservation contract reconstruction (code+test): `src/index.ts`, `src/video/media-buffer-reservations.ts`, `tests/media-reservation-contract.test.ts`
- Migration candidate (audit only, NOT applied): `audit/final-01/closure-006/migration-candidate-media-buffer-release.sql`
- Handoff package docs: `docs/handoff/*`

No production changes. No DB migrations applied. No push performed.

## 3) Required reading (in order)

1. `AGENTS.md`
2. `docs/roadmap/MASTER-ROADMAP-FINAL.md`
3. `docs/roadmap/PROGRESS.md`
4. `docs/roadmap/ACCEPTANCE-REGISTER.json`
5. `docs/roadmap/DEPENDENCY-MATRIX.md`
6. `docs/roadmap/EXECUTION-QUEUE.json`
7. `docs/roadmap/OWNER-DECISIONS.md`
8. `docs/design/OWNER_COCKPIT.md`
9. `docs/handoff/CANONICAL-BASELINE.md`
10. `docs/handoff/API-INVENTORY.md`
11. `docs/handoff/SECURITY-SCAN.md`
12. `docs/handoff/REMAINING-BLOCKERS.md`

## 4) Architecture / contracts (source of truth)

- Backend entry: `src/index.ts` (Fastify, 321 route registrations; see API inventory)
- Modules: `src/jobs.ts`, `src/orchestration.ts`, `src/workflows.ts`, domain modules under `src/`
- Shared libs: `lib/` (db/auth/security/llm/skills-store/crypto/rate-limit/etc.)
- Prisma schema: `prisma/schema.prisma` (Prisma 7)
- Migrations: `prisma/migrations/*` (reconciliation required per FINAL-02; do not apply blindly)
- Smart Setup: `src/smart-setup/*`, `docs/smart-setup/*`
- Production adapters: `src/production/*` (adapter contract/manifest/registry/store + adapters)
- Governance: STOP/kill-switch (`src/stop-gate.ts`, `lib/security.ts`), workspace auth/RLS (`lib/db.ts`, middleware in `src/index.ts`)

## 5) Local setup (no secrets)

Prereqs: Node 22+ (repo currently validated in closure evidence on Node v22.23.5), npm, PostgreSQL for DB-backed tests, ffmpeg/ffprobe for media runtime checks.

Config (local only): copy `.env.example` to local env (do not commit). Required: `DATABASE_URL`, `SESSION_JWT_SECRET` (32+). Optional: `APP_ENV`, `CORS_ORIGIN`, `PORT`, `TRUST_PROXY`, `MECE_DASHBOARD_TOKEN`, `OLLAMA_API_KEY` (never expose to frontend).

Install (only if owner-approved in this environment): `npm install` (runs prisma generate). No unapproved installs.

## 6) Verification commands (evidence from closure-007; re-run in target env)

Closure-007 (same code baseline, 2026-12-20) recorded PASS:
- `node node_modules/prisma/build/index.js validate` (schema)
- `node node_modules/prisma/build/index.js generate --schema=prisma/schema.prisma` (PASS)
- `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` (EXIT 0)
- `npm run build` (PASS)
- `node node_modules/vitest/vitest.mjs run tests/media-reservation-contract.test.ts` (5/5 PASS)

Not freshly re-run in this handoff session due missing local node_modules/generated prisma in this worktree and historical typecheck timeout risk; use isolated env with deps installed.

DB/RLS/STOP runtime suites require owner-authorized isolated test DB (non-superuser role for RLS proofs). No production DB mutation.

## 7) Frontend / Owner Cockpit

- Owner Cockpit design is binding: `docs/design/OWNER_COCKPIT.md`
- Frontend is served by the app (Fastify/static + cockpit routes in `src/index.ts`); verify UI in local run.
- Frontend must not contain secrets. Backend enforces workspace auth + STOP/approval gates.

## 8) Governance / safety (non-negotiable)

- STOP ACTIVE. Kill-switch/STOP gates must remain fail-closed before side effects.
- FREE ONLY. No paid APIs/credits.
- No live publishing/OAuth/payments/production deploy without explicit owner approval.
- No destructive git ops. No push/merge without explicit owner approval.
- No secrets in logs/docs/chat.

## 9) Known limitations / blockers

See `docs/handoff/REMAINING-BLOCKERS.md`. Key: GitHub push not executed (owner approval required), Merge #179 unconfirmed, DB migration/RLS runtime acceptance pending isolated authorized DB, FFmpeg runtime verification needed in target env.

## 10) Handoff decision

**HANDOFF_BLOCKED** for Emergent cloning from GitHub until owner approves and canonical branch is pushed. Local canonical baseline is prepared and evidenced.
