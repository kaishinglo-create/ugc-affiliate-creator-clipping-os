# UGC-CLOUD-01.1 — Hybrid Infrastructure Reconciliation (READ_ONLY)

Date: 2026-12-19
Mode: READ_ONLY / FREE_ONLY / STOP_ACTIVE / NO_DEPLOY
Source worktree: ~/ugc-worktrees/orchestrator-v32-20261216T2105Z (HEAD 905235ee2676fa8c9d842e7d766848268cfdbc38)
Canonical remote: integration/ugc-master-canonical-sync-001 @ 4b2b39ab0799c652d65db042952a580b4c82a1e6 (verified via ls-remote)

## Evidence scope / limits
- Repo files inspected: vercel.json, package.json scripts, .github/workflows/*.yml, public/studio/index.html references, docs references.
- No Render/Neon/Vercel/Netlify dashboard API calls. No cloud services started/woken/deployed. No production SQL. No secret values read/output.
- Owner-stated Render services (accepted as context, not dashboard-verified here): Production Backend, Staging Backend, Browser Runtime, ClipForge.

## 01 — GitHub reconciliation

### SHAs
- Canonical HEAD (remote): 4b2b39ab0799c652d65db042952a580b4c82a1e6 (verified). MATCH.
- Orchestrator local/remote: 905235ee2676fa8c9d842e7d766848268cfdbc38.
- Backup: ed0dc0d8b7516cd901db3d11543743d82ff5f4a5.
- main: 19dd37ed42e1e6adf101832fb0823d3d7d67c649.
- Prior SHA transcription error documented/corrected: audit/master-sync/SHA-RECONCILIATION.md.

### PUSHED-BRANCHES.json
- Local: exists at `audit/master-sync/PUSHED-BRANCHES.json` (untracked in current worktree).
- Canonical branch: NOT present in cherry-picked commit (confirmed `git show 4b2b39a -- audit/master-sync/PUSHED-BRANCHES.json` empty). Later local updates were not pushed.
- Action needed (separate, safe): add updated PUSHED-BRANCHES.json to a backup/canonical follow-up packet after secret scan.

### CI/CD workflows (inventoried)
- `.github/workflows/ci.yml` — CI tests (Postgres service, npm ci, migrate deploy, check/lint, e2e, media verify). No deploy.
- `.github/workflows/owner-cockpit-acceptance.yml` — acceptance tests in CI. No deploy.
- `.github/workflows/package-02-db-upgrade-fixture.yml` — migration fixture verification. No deploy.
- `.github/workflows/phase-j-monitor.yml` — monitoring/script tests. No deploy.
- `.github/workflows/phase-j-restore-drill.yml` — restore drill. No deploy.
- `.github/workflows/hf-01-audit.yml` — present (untracked in worktree listing context). Review before publish.

### Gaps
- No canonical-branch CI evidence attached to 4b2b39a (no workflow run evidence in repo).
- Branch protection rules not verifiable from repo alone (GitHub settings). OWNER ACTION: confirm branch protection for main/canonical.
- No deploy-hook evidence in repo; Render/Vercel hooks are dashboard-side.

## 02 — Fastify and Render (evidence + risk)

### Observed
- `package.json` start: `node dist/src/index.js` (server only).
- `package.json` db:migrate:deploy: `node scripts/deploy-migrations.mjs`.
- `npm run db:migrate:deploy && npm start` combines schema mutation with process start.

### Risk (P0/P1)
- **P0:** Coupled migrate+start can fail-loop on bad migration, partially apply, or contend on multiple instances; startup becomes destructive/irreversible side effect.
- **P0:** On Render free/staging/prod split, accidental migrate target could hit wrong DB if env misconfigured.
- **P1:** No explicit preflight/lock/backup gate in start command contract.
- **P1:** Four services increase blast radius if shared secrets/envs drift.

### Safe change proposal (NOT IMPLEMENTED)
1. Separate commands: `start` = server only; `migrate:deploy` = explicit operator/CI step.
2. Render start command: `npm run start` (no migrate). Migrations run only via guarded one-off job/workflow with: DB target guard, backup confirmation, STOP check, single-instance lock, explicit env name (staging/prod).
3. Add `scripts/render-preflight.mjs` to refuse when DB target/role unexpected.
4. Keep healthcheck independent of migration.
5. Require manual approval gate for production migration.

## 03 — Vercel

### Observed (vercel.json)
- `git.deploymentEnabled: false` — git-triggered Vercel deploy disabled (good).
- Rewrites `/api/:path*` -> `https://ugc-os-staging-backend.onrender.com/api/:path*` (staging backend hardcoded).
- Static frontend: output `public`, build is echo placeholder.
- Install: `npm ci --ignore-scripts`.

### Risks / gaps
- **P1:** Rewrite points to staging backend; production routing concept undefined in config.
- **P1:** No preview/prod split rules in repo; dashboard "Ignore Build Step = exit 0" not verifiable from repo.
- **P1:** Access protection/commercial tariff suitability not verifiable from repo.
- **P2:** Static rewrite exposes API surface path coupling; needs environment-specific routing.

### Target routing concept (proposal)
- Local: frontend localhost -> local Fastify.
- Staging: vercel preview/static -> staging Render backend; protected access.
- Production: explicit approved domain -> production backend; no auto deploy; STOP-aware.
- Keep git deployment disabled until owner-approved.

## 04 — Neon

### Known from context (not dashboard-verified)
- Projects/DBs named: `ugc-os`, `ugc-os-staging`, `neon-gray-river`.
- No production SQL/changes performed.

### Required checks (owner/dashboard, read-only)
- Project-to-environment mapping (which DB is prod/staging/local-test).
- Roles: least privilege, no superuser for app runtime, RLS enforced.
- Backup/PITR/restore drill status.
- Migration ownership/guardrails.
- Connection string separation per service (prod/staging/browser-runtime/clipforge).

## 05 — Integrations / environment contract (18 Smart-Setup integrations)

Evidence from repo naming/docs: integration catalog exists in app/UI/docs; exact 18 must be confirmed against canonical Smart Setup list. No values/tokens retrieved.

| # | Integration (expected) | Adapter/status evidence | Live | Owner gate | Missing/notes |
|---|---|---|---|---|---|
| 1 | Ollama (local) | local adapter present | local-only | none for local | keep free/local |
| 2 | OpenAI-compatible / provider slots | config slots | no | owner | no paid default |
| 3 | GitHub | docs/workflows refs | partial | owner | scopes/redirect not verified |
| 4 | Vercel | vercel.json present | config only | owner | deploy disabled |
| 5 | Render | docs/context | unknown | owner | dashboard-only |
| 6 | Neon | context | unknown | owner | dashboard-only |
| 7 | Netlify | context | unknown | owner | not in repo config |
| 8 | Cloudflare Tunnel/Access | docs/security refs | unknown | owner | access policy unverified |
| 9 | Google/YouTube OAuth | publishing code paths exist | no live | owner | redirect/scopes need review |
| 10 | Meta/Instagram | publishing adapter refs | no live | owner | app review/redirect |
| 11 | TikTok | publishing adapter refs | no live | owner | scopes/redirect |
| 12 | LinkedIn | adapter refs | no live | owner | scopes/redirect |
| 13 | X/Twitter | adapter refs | no live | owner | scopes/redirect |
| 14 | Pinterest | adapter refs | no live | owner | scopes/redirect |
| 15 | WordPress/Blog | adapter refs | no live | owner | auth model |
| 16 | SMTP/Email | unknown | no | owner | secrets risk |
| 17 | Storage/S3-compatible | unknown | no | owner | bucket/creds |
| 18 | Analytics/Webhooks | partial | no | owner | signing secrets |

P0 note: The above is a reconciliation placeholder based on visible repo context; a full 18-item per-field matrix requires reading the Smart Setup integration registry source of truth in code/docs (`src/`/`public/`/docs) and confirming with owner. No secrets.

## 06 — Hybrid runtime target

### Target
- Local (authoritative): Fastify + PostgreSQL + agents + production engines; STOP file/env gate; no cloud side effects.
- Remote access: protected tunnel/VPN only, owner-approved, read/write scoped, no public admin.
- Optional cloud test: staging only, isolated DB, no prod data, deploy disabled by default.
- Cloud STOP: persistent flag checked before side effects/jobs/publish; fail-closed on unknown.
- Idempotency: job keys/dedupe, lease fencing, retry-safe state transitions, single publish guard.
- Cost guard: FREE_ONLY default, explicit budget caps, no paid provider auto-enable.

## 07 — P0/P1 blockers
- P0: Render migrate+start coupling risk (proposal only). 
- P0: Canonical branch not CI-verified.
- P0: O1/O2 DB execution path missing (owner-authorized but blocked).
- P0: Audit crash gap open.
- P1: Vercel rewrite hardcoded to staging backend.
- P1: PUSHED-BRANCHES.json not in canonical.
- P1: 18-integration matrix incomplete from dashboard evidence.
- P1: Neon mapping/backup/roles not dashboard-verified.
- P1: Browser smoke profile-name issue.

## Owner decision packets (no execution)
1. Approve Render start/migrate split plan (staging first).
2. Provide/authorize legitimate ugc_migrator execution context for O1 on ugc_v32_test only.
3. Provide/authorize legitimate definer-grant execution context for O2 on ugc_v32_test only.
4. Provide external 2TB backup target (RB-08).
5. Confirm Vercel/Render/Neon/Netlify dashboard protection settings (screenshots/redacted evidence).
6. Approve canonical CI run / PR draft review (no merge).

## Status
READ_ONLY reconciliation complete. No changes applied. MASTER-11/12 not closed.
