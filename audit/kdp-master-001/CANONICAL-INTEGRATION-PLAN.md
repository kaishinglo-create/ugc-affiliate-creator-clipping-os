# CANONICAL INTEGRATION PLAN

## Current isolated implementation
- Branch/worktree: `feature/kdp-department-foundation` / `~/ugc-worktrees/ugc-kdp-foundation-001`
- Base: `4282935d0329bb6a9b89e92297e73e3c66b37b9e`

## Changed files (this worktree)
- `src/kdp/routes.ts` (new)
- `src/index.ts` (register KDP routes)
- `public/app.js` (KDP UI replacement + load/create handlers)
- `tests/kdp-foundation-contract.test.ts` (new)
- `prisma/migrations_prepared/20261219000000_kdp_foundation/migration.sql` (prepared, not active migration)
- `audit/kdp-master-001/*` (reports)
- `docs/completion/controller/STOP` (safety marker in isolated worktree)

## Safe integration path
1. Review diff against canonical (`4282935`) in isolated worktree.
2. Run targeted KDP contract test + relevant UI/API tests on resource-capable runner.
3. Do not apply prepared migration without owner/DB authorization.
4. Cherry-pick/merge only reviewed KDP commits into canonical integration branch after acceptance.
5. Do not touch dirty cockpit worktree or foreign worktrees.

## Risks
- UI changed in large `public/app.js`; needs frontend-controls/owner-cockpit contract rerun.
- Migration draft not applied; relational model not active.
- No full regression.
