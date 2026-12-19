# CANONICAL INTEGRATION MATRIX (SYNC-006)

| Component | Source | Safe to export now | In canonical (4b2b39a) | Blocker | Next action |
|---|---|---:|---:|---|---|
| Fastify backend/core | orchestrator branch+dirty overlay | partial | branch code yes, dirty no | dirty overlay review | packetize PRODUCT_CODE only |
| Prisma/migrations | repo | partial | yes (committed) | O1/O2 execution | no prod migration |
| Owner Cockpit UI | 306 dirty files main worktree | no (bulk) | partial/old | classification+scan | packetize |
| Smart Setup | 2 worktrees (9+9) | no (bulk) | not integrated | MASTER-12 dependency + review | backup only |
| Agent/orchestration | orchestrator code | partial | yes | audit crash gap | fix+test |
| Browser Gateway | code/tests | partial | yes | smoke/profile-name | fix auth UI |
| Media/HyperFrames/Agnes/ClipForge | worktrees+code | no (bulk) | partial | license/runtime gates | backup packet |
| UGC Affiliate | code | partial | yes | E2E proof | verify |
| Clipping Studio | code | partial | yes | E2E proof | verify |
| Creator Revenue | code | partial | yes | E2E proof | verify |
| Amazon KDP | code | partial | yes | E2E proof | verify |
| Governance/STOP/Security | code/docs | partial | yes | audit crash gap/O1/O2 | fix/owner gates |
| Online/Hybrid infra | docs/config | docs only | partial | dashboard verification | CLOUD-01 decisions |
| Tests/CI | repo | partial | yes | canonical CI run | run on canonical |
