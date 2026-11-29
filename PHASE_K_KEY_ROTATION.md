# Credential key rotation
Internal workspace rotation primitive: src/api-integration-center/rotation.ts. Dry run by default; apply requires explicit previous key. Both provider and account rows are re-encrypted atomically, with compare-and-swap and audit. Maximum 500 rows per workspace; larger inventories fail closed.

Before operational use: stop writers, take verified encrypted backup, inventory every workspace, configure new current and previous key securely, restart only in an authorized maintenance window, dry run all workspaces, apply explicitly, verify all rows with current key alone, then retire previous key. Never log keys. Retain backup recovery key securely. No production rotation has been performed. Integration tests remain required.

## CLI
After npm run build, use node --env-file=.env scripts/credential-rotation.mjs --dry-run WORKSPACE_ID. Apply only with CREDENTIAL_ROTATION_MAINTENANCE=1 and --apply. Then run --verify-current for every workspace. The flag is an operator assertion, not a proof that writers are stopped. Never retire the previous key until every workspace and backup recovery requirement is checked.
