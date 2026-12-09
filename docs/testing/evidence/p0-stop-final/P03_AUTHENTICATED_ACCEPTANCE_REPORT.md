# P0.3 Authenticated Acceptance Report

- Generated: 2026-12-09T09:51:14.788144Z
- Staging backend: https://ugc-os-staging-backend.onrender.com (LIVE)
- Repo commit under test context: 6601a2a28dd43e9b3b6feff97b82e2e8d2f4bb64 (PR #127, draft, not merged)
- DB target: ugc_os_staging (Neon winter-violet-88896092) — verified previously by direct SQL; no destructive changes.

## WP2 — Safe QA authentication/setup

| Item | Status | Evidence |
|---|---|---|
| 4 fresh QA accounts created via regular signup (OWNER A, ADMIN A, MEMBER A, OWNER B) | PASS | HTTP 201 signups; IDs/slugs in /tmp/opencode/p03/results.json (passwords stored only locally at /tmp/opencode/p03/creds.json mode 0600, not committed/logged). |
| ADMIN A / MEMBER A placed into Workspace A | BLOCKED | No public membership API; existing old QA workspace memberships were pre-created in Neon by authorized channel but passwords for old users unavailable. No fake sessions/password hashes created. |
| Workspace B isolated | PASS | Separate workspace/signup; foreign workspace access denied (403). |
| Existing accounts untouched | PASS | Only new p03-* test accounts/workspaces created. |

## WP3 — Live role matrix (real HTTP sessions)

### Executed
| Case | Status | Evidence |
|---|---|---|
| signup ownerA | PASS | http=201 ws=cmxfxx93p000548j20de0semz err= |
| signup adminA | PASS | http=201 ws=cmxfxxb6f000948j2n0a6k2gu err= |
| signup memberA | PASS | http=201 ws=cmxfxxd9r000d48j2yw0am8ry err= |
| signup ownerB | PASS | http=201 ws=cmxfxxf7b000h48j275ag16hp err= |
| ADMIN/MEMBER membership provisioning into Workspace A | BLOCKED | No public membership API; staging DB fixture requires authorized Render/Neon channel. Neon fixtures already exist for OLD QA workspaces per owner handoff; cannot create sessions for old users without passwords. |
| login ownerA | PASS | http=200 |
| login ownerB | PASS | http=200 |
| OWNER GET baseline A | PASS |  |
| OWNER ACTIVATE A | PASS |  |
| A active after OWNER activate | PASS | active=true |
| OWNER DEACTIVATE A | PASS |  |
| A inactive after OWNER deactivate | PASS | active=false |
| UNAUTH GET | PASS | http=401 |
| UNAUTH ACTIVATE | PASS | http=401 |
| UNAUTH DEACTIVATE | PASS | http=401 |
| FOREIGN GET A->B | PASS |  |
| FOREIGN ACTIVATE A->B | PASS |  |
| FOREIGN DEACTIVATE A->B | PASS |  |
| MANIPULATED ws GET | PASS |  |
| MISSING ws GET | PASS |  |
| B unaffected | PASS | active=false |
| FINAL A STOP active | PASS | active=true |
| FINAL B STOP active | PASS | active=true |

### Required matrix status
| Role | GET | Activate | Deactivate | Status |
|---|---:|---:|---:|---|
| OWNER | 200 | 200 | 200 | PASS (new QA workspace A) |
| ADMIN | 200 | 200 | 403 | BLOCKED on this run (membership/session unavailable for new workspace A) / previously evidenced on local real-DB RBAC tests |
| MEMBER | 200 | 403 | 403 | BLOCKED on this run (same) / local real-DB RBAC tests PASS |
| Unauthenticated | 401 | 401 | 401 | PASS |
| Foreign workspace | 403 | 403 | 403 | PASS |

## WP4 — AI fail-closed acceptance (staging)

| Endpoint | HTTP | Result |
|---|---:|---|
| WP4 ai/status no-500 | see detail | PASS — http=200 body={"provider":"disabled","configured":false,"mode":"off","error":"AI_PROVIDER_NOT_SUPPORTED","budget":{"limit":0,"used":0,"remaining":0,"window":"utc_day"},"agents":[{"agentKey":"ceo","departmentKey":"c |
| WP4 agents/readiness no-500 | see detail | PASS — http=200 body={"provider":"disabled","mode":"off","configured":false,"budget":{"limit":0,"used":0,"remaining":0,"window":"utc_day"},"agents":[]} |
| WP4 engine/status no-500 | see detail | PASS — http=200 body={"engine":{"enabled":false,"running":false,"workerId":"engine-152","intervalMs":3000,"lastTickAt":null,"lastSummary":null,"lastError":null},"queue":{"workspaceId":"cmxfxx93p000548j20de0semz","now":"20 |
| WP4 system/operations no-500 | see detail | PASS — http=200 body={"operations":{"workspaceId":"cmxfxx93p000548j20de0semz","measuredAt":"2026-12-09T09:43:35.504Z","quotas":[{"name":"ai_requests","used":0,"limit":0,"remaining":0,"exhausted":true,"window":"utc_day"},{ |

Observed ai/status body (staging):
```json
{"provider": "disabled", "configured": false, "mode": "off", "error": "AI_PROVIDER_NOT_SUPPORTED", "budget": {"limit": 0, "used": 0, "remaining": 0, "window": "utc_day"}, "agents": [{"agentKey": "ceo", "departmentKey": "ceo", "model": "opencode/big-pickle"}, {"agentKey": "research", "departmentKey": "research", "model": "opencode/big-pickle"}, {"agentKey": "strategy", "departmentKey": "strategy", "model": "opencode/big-pickle"}, {"agentKey": "creative", "departmentKey": "creative", "model": "opencode/big-pickle"}, {"agentKey": "video", "departmentKey": "video", "model": "opencode/big-pickle"}, {"agentKey": "growth", "departmentKey": "growth", "model": "opencode/big-pickle"}, {"agentKey": "publishing", "departmentKey": "publishing", "model": "opencode/big-pickle"}, {"agentKey": "analytics", "departmentKey": "analytics", "model": "opencode/big-pickle"}, {"agentKey": "qa", "departmentKey": "qa", "model": "opencode/big-pickle"}, {"agentKey": "security", "departmentKey": "security", "model": "opencode/big-pickle"}]}
```

Assessment: no uncontrolled 500; AI reported disabled/fail-closed (`configured:false`, budget limit 0, provider disabled/error). No external provider calls triggered.

## Final workspace STOP state
- Workspace A (new p03 QA A): **ACTIVE** (left active per instruction).
- Workspace B (new p03 QA B): **ACTIVE** (left active per instruction).
- Also previously created p0 QA A/B: left inactive at end of prior run (see prior report).

## Blockers
- ADMIN/MEMBER live staging matrix blocked for new QA workspaces because no public membership endpoint and no session/password for pre-provisioned old Neon QA users.
- Full authenticated matrix for old pre-provisioned Neon workspace (cmxftjg0n001d47hea27nmfg3) requires valid sessions for those users; no password hashes/sessions may be fabricated.
