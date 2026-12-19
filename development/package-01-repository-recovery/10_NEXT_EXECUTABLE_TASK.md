# 10 Next Executable Task

## Abgeschlossen (Continuation 04/05)
- origin/main fetched: `323e7ce8a84b6a48d4b726aa82bcecad72cdb0ec` (CI run 49208322502 SUCCESS).
- Deployment-Governance geprüft: Repo-Workflows nur CI (push/PR), keine Vercel/Render-Deploy-Steps im Repo. Render/Vercel owner-reported deaktiviert.
- STOP-Fix auf current main portiert: `7917efa` (`integration/package-01-stop-fix-v2`) — tsc PASS, 4/4 unit tests PASS, prisma generate PASS, 2x build PASS.
- DB-Recovery auf current main portiert: `cdc96f7` (`integration/package-01-db-recovery-v2`) — SHA256 MATCH beide, prisma validate/generate PASS.
- Draft PRs erstellt:
  - #144 https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/144 (STOP fix)
  - #145 https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/145 (DB recovery)

## Nächste ausführbare Aufgaben (ohne DB-Freigabe)
1. Auth/Session: `createSession`/`prisma.session.create` Pfad lokalisieren, historischen Timeout reproduzieren (read-only/isoliert), minimalen Fix nur mit Evidence.
2. Batch 01: lokale WIP-Diffs für Auth/RLS/Workspace-Isolation/Job-Idempotenz gegen `323e7ce` prüfen (keine N.9-Duplizierung, keine ClipForge-Guard-Regression).
3. N.8 Clipping UI/API-Verträge, N.10 Rechteverwaltung, O.9 Attribution — WIP-Dateien einzeln prüfen und sichere Gruppen integrieren.
4. Remotion-WIP (engine/jobs REMOTION_RENDER) separat klassifizieren (B-P01-004 Abhängigkeit).

## Blocker (Owner/Umgebung)
- Isolierte Test-DB für DB-backed STOP/Engine/Governance-Tests und Migration-Apply/Upgrade-Pfad.
- B-P01-004 Remotion enum produktive/DB-Anwendung braucht Freigabe+Backup+Rollback.
- PR #143 conflicting (unberührt).
