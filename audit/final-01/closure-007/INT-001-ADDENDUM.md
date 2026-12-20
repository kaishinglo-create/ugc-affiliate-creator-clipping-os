# INT-001 Addendum (CLOSURE-007)

Baseline übernommen: `audit/final-01/closure-006/INT-001-DELTA-MATRIX.md` (unverändert).

## Konkrete Paketzuordnung für zuvor BLOCKED Quellen (evidence-basiert, kein Feature-Port)

| Quelle | Konkrete Zuordnung | Nächster Schritt | Status |
|---|---|---|---|
| Agnes | UI/Studio package (Agnes studio foundation/flows) -> nach INT-001/FINAL-02 Gates, nur bei package-scope diff | Gezielter diff gegen canonical UI routes/components | BLOCKED (kein Port) |
| HyperFrames | Render/Composer package (hyperframes render/budget reservations) -> FINAL-02/03 nach DB/RLS | Gezielter diff auf migrations/tests/src/video | BLOCKED |
| Remotion | Content-production/render pipeline package | Prüfen gegen bestehende remotion tests/render contracts | BLOCKED |
| KDP | KDP business package (routes/workflows) | Gezielter diff; keine live provider actions | BLOCKED |
| Smart Setup | Onboarding/setup package | Gezielter diff gegen setup routes/config | BLOCKED |
| Dirty overlays (historische Worktrees) | INT-001 -> paket-spezifischer Port-Backlog | Nur per Dateikategorie/Hash-Vergleich | BLOCKED |
| Stashes (12) | INT-001 recovery triage | Patch-check/Apply in isoliertem Clone pro Stash (einzeln) | PARTIAL (stash-0 check OK) |
| PRs/remote | Git-Sync/OD-FINAL-012 | Push nur nach Gate; kein main merge | BLOCKED |

Keine Blind-Merges. Keine Feature-Portierungen.
