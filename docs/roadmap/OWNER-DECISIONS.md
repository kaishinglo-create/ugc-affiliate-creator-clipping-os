# Owner Decisions (Roadmap 4.0)

| ID | Decision | Status | Impact |
|---|---|---|---|
| OD-AUD-001 | Kanonischen Integrationskandidaten wählen (empfohlen: frischer Worktree von `origin/main` 6611ffe; lokale Dirty-Overlays als Patch-/Reconcile-Input) | OPEN | FINAL-01/INT-001/INT-002/INT-003 |
| OD-AUD-002 | Isolierte Test-DB für Migration-Reconcile + RLS/DB-Tests autorisieren (kein Prod) | OPEN | FINAL-02/03, DB-001, SEC-002 |
| OD-AUD-003 | Umgang mit `/tmp/ugc-master11-main` Reservation-Delta (integrieren/portieren/verwerfen nur mit Evidenz) | OPEN | INT-002 |
| OD-AUD-004 | Agnes semantic-merge Ziel/Scope autorisieren | OPEN | INT-003/FINAL-05 |
| OD-AUD-005 | HyperFrames include/defer + Lizenz/Runtime-Gates | OPEN | FINAL-05 |
| OD-AUD-006 | Remotion/ClipForge Runtime-Aktivierung/Lizenz/Provenance | OPEN | FINAL-05 |
| OD-AUD-007 | KDP Scope (MVP/full/defer) | OPEN | FINAL-05/15 |
| OD-AUD-008 | Smart-Setup-Kandidaten-Integration (welcher Worktree ist Basis) | OPEN | FINAL-10 |
| OD-AUD-009 | Recht/Compliance Sign-off für Provider/Runtime-Aktivierungen | OPEN | EXT-08/FINAL-19 |
| OD-AUD-010 | Disposition 5277 untracked Dateien (keep/move/archive by class) | OPEN | FINAL-01/OPS |
| OD-FINAL-011 | Externer 2TB Backup-Datenträger bereitstellen/mounten | OPEN | WP04 Backup |
| OD-FINAL-012 | FINAL-01 Docs-Commit/Push nur bei erfüllten Gates bestätigen (Branch/Preview-Risiko) | OPEN | WP07 |
| OD-FINAL-013 | Reservation-Rekonstruktion autorisiert wenn Originale nicht vollständig wiederherstellbar (nicht als Original-Recovery bezeichnen) | CONFIRMED_LIMITED | INT-002/FINAL-01 |
| OD-FINAL-014 | Acceptance-Dependency-Korrektur: DB-Migration/RLS-Runtime-Abnahme nach FINAL-02/03; FINAL-01 auf Recovery/Backup/Kanon/Rekonstruktion/stat+contract-ohne-DB/Docs/Sync-Gates begrenzt | CONFIRMED_LIMITED | FINAL-01/02/03 |

## Binding constraints
- FREE_ONLY default. HYBRID_BUDGET nur separate Freigabe.
- STOP bleibt aktiv/unabhängig.
- Keine Live-Provider/Publishing ohne separate Freigabe.
- Keine Prod-DB/Deployments.
