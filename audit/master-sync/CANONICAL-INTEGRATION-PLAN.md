# CANONICAL INTEGRATION PLAN (SYNC-005)

## Target
- Canonical branch: `integration/ugc-master-canonical-sync-001` @ 4b2b39a (origin/main base preserved)

## Required order (fail-closed)
1. Security/STOP/governance (stop-gate, authz, RLS, audit, no secrets)
2. DB/Prisma/migrations (idempotent, test DB only)
3. Controller/agents/orchestrator
4. 4 business domains (UGC Affiliate, Clipping Studio, Creator Revenue, Amazon KDP)
5. Production engines (HyperFrames/Agnes/ClipForge adapters) — only safe/local contracts
6. Owner Cockpit / Dashboard / PWA
7. Smart Setup (only after dependency gates)
8. Tests/acceptance evidence
9. Docs/roadmaps

## Inputs to integrate (curated)
- Orchestrator dirty overlay: classify 655 files (`FULL-IMPLEMENTATION-INVENTORY.json`) into safe packets A-H.
- Owner Cockpit dirty overlay (306) — separate packet.
- Smart Setup worktrees (2) — separate packet.
- HyperFrames worktrees — separate packet.
- Stash exports — inspect patch-by-patch; only safe hunks.

## Rules
- No blind merge. No overwrite of newer security fixes.
- No duplicate/conflicting migrations.
- No UNKNOWN/secret files.
- Per-packet: manifest, secret scan, staged diff review, tests, commit, push, SHA verify.
