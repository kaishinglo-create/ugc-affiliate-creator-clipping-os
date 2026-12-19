# ClipForge cloud-only architecture

Owner decision: no local computer or local Docker dependency. Vercel hosts the cockpit, Render hosts orchestration and the isolated ClipForge worker, Neon owns job and approval state. Media storage is a separate cloud capability, not yet selected.

## Current evidence
- Render service ugc-clipforge, free plan, Frankfurt, auto-deploy off.
- Existing public gateway permits only GET /healthz; production routes remain denied.
- PR #136 head 104ea9d passed CI and Phase J monitoring before this documentation change.
- No real video render or verified commercial entitlement yet.

## Acceptance sequence
1. Pin reviewed worker image/commit. Keep public UI, settings, arbitrary proxy and provider configuration inaccessible.
2. Implement authenticated, narrowly scoped worker protocol. Bind every job to workspace and immutable approved payload. Use isolated per-job files and reject arbitrary remote URLs. No generic upstream MCP passthrough.
3. Enforce STOP, kill switch, revocation, lease and idempotency before dispatch. Unknown cost or rights evidence fails closed. No paid fallback.
4. Select object storage with verified quotas, private objects, expiring scoped access, retention and deletion. Never treat ephemeral Render disk as durable storage.
5. Run one bounded synthetic 9:16 render with owned assets, no external paid API. Record wall time, peak memory, output validity, costs and failures. Do not publish.
6. Only after successful benchmark and security tests enable an approved production workflow. Free Render can sleep and has limited memory; no always-on SLA is assumed.

## Blockers
No authenticated production gateway, durable media store, verified provider entitlement or real render benchmark. No paid plan changes authorized. Review AGPL obligations before production. Existing health-only deployment stays unchanged until a tested gateway is available.
