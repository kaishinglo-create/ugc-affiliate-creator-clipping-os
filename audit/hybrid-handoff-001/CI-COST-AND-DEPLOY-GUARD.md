# CI COST AND DEPLOY GUARD

## Workflow review (read-only)

### ci.yml
- Triggers: `push` to `main`, `pull_request` to `main`.
- Runner: `ubuntu-latest` (GitHub-hosted minutes).
- Steps: checkout, Node 20 setup, npm ci, prisma validate/generate, typecheck/build, start local postgres service, `db:migrate:deploy` using `MIGRATION_DATABASE_URL`/`DATABASE_URL` secrets, run tests/check.
- **Deploy risk:** no production deploy step found.
- **DB side effect:** runs migrations against CI DB secret target (test/CI DB, not prod per workflow design) — still a side effect.
- **Cost:** Actions minutes/storage; depends on GitHub plan quota.

### owner-cockpit-acceptance.yml
- Trigger: manual/PR (review exact trigger before use).
- Runs acceptance checks; may use DB/migrations.
- **Cost:** Actions minutes.

### package-02-db-upgrade-fixture.yml
- Trigger: manual/PR.
- DB fixture upgrade test. **Cost:** Actions minutes.

### hf-01-audit.yml
- Trigger: manual/PR. Audit workflow.

### phase-j-monitor.yml / phase-j-restore-drill.yml
- Check triggers for schedule/cron before enabling. Scheduled runs consume minutes automatically.

## Guards (must hold)
- No merge to `main` without owner approval.
- No production deploy workflow to be added/triggered.
- No external live provider calls in CI.
- No paid services.
- Confirm Actions minutes/quota before PR/push.
- Do not trigger workflows until owner explicitly approves.
