# SYNC-011 isolated candidate handoff

Candidate branch: integration/ugc-master-canonical-sync-011; verified main: 12bc3efe564df253cd847f1b54c2f960614f1646; parent: c875e80272eb0e5de790c78808097cc7159e237d.

Read PUSHED-BRANCHES.json. Locally fetch without checkout of dirty worktrees, verify all remote SHAs, preserve original snapshots, use a separate worktree, and reconcile existing local manifests without replacing local evidence. No force-push, main merge, deployment, live provider, paid action or production migration. Keep STOP active.

Run isolated typecheck, build, Prisma validate, CI and browser/4-business acceptance. Review merged Fastify browser actor guards, STOP, Agnes roles/kill-switch, audit hook and Smart Setup. Confirm migration hashes and fixture roles. Compare remaining canonical evidence, original exports, docs and stashes; do not blindly replay. Only close MASTER-11/12 on verified evidence. RB-08 external device, AuditEvent/MediaReservation role execution, audit crash gap, MT-044, INT-05, full business E2E and T-PROD/RB-09 remain separate gates. No production authorization.
