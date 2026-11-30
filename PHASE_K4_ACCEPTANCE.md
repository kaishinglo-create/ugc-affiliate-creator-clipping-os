# K.4 — Autonomie, Recovery, Improvement (2026-11-30)

Branch `main` (uncommittete Änderungen), Baseline `a159c83` ·
Freeze `745cff4a560d2701a932dc3ef2575930e35a2af01248d4e08329de96f6fe0f01`
(296 Dateien).

## Implementiert

- **`src/k4-governance.ts`**: zentraler Autonomie-Gate in einer
  Workspace-Transaktion: Kill-Switch, STOP-Policy, menschliche Freigabe
  (`entityType: autonomous_action`, `entityId: actionType`, Ablauf/Widerruf),
  hartes Tagesbudget über Audit-Events und Sandbox-Command-Policy. Jede
  erlaubte Aktion erzeugt ein Audit-Event.
- **Routes** `GET /api/k4/governance`, `POST /api/k4/governance/check`
  (Operator-Rolle).
- **`recoveryStopped()`** erhält einen konfigurierbaren Stop-Dateipfad
  (`PHASE_K_RECOVERY_STOP_FILE`) mit unverändertem Produktionsdefault —
  isolierte Tests müssen das Repository-STOP-File nicht mehr manipulieren.
- Negative Cross-Workspace/Checks: `tests/k4-governance.test.ts` (4/4): fehlende
  und gefälschte Freigaben, Budgetkappe, Kill-Switch, Sandbox-Blockade,
  Audit-Evidenz, echte Statusanzeige.
- Bestehende K.4-Funktionen geprüft: Approval-Gates, Retry/DLQ, Sandbox-
  Policy, Kill-Switch, Rollback/CAS, Recovery-Windows und Audit — 34/34 in
  8 gezielten Suiten.

## Quality Gates

- Typecheck/ESLint/Build PASS.
- Vollständige Suite **437/437 in 115 Dateien** (Baseline 433/114 erhalten,
  4 neue K.4-Tests).
- Zwei isolierte `qa:full`-Läufe: `qa-full-2026-11-30T11-26-14-594Z-44849`
  (437/437, 801,55 s) und `qa-full-2026-11-30T11-41-02-219Z-47926`
  (437/437, 799,32 s), je Exit 0, Watchdog aus.
- Secret-Scan inkl. untracked: 4 Werte × 609 Dateien → 0 Treffer.
- Playwright **9/9**, MECE **30/30**, Frontend **23/23**; Medienregression PASS
  (echte Videos 1080×1920 / 1920×1080 / 1080×1080).

## Hinweis zur lokalen Umgebung

Das unversionierte STOP-File bleibt während der QA aktiv. Für Tests wird
ausschließlich `PHASE_K_RECOVERY_STOP_FILE` auf eine nicht existierende
Isolationsdatei gesetzt (in CI ist das STOP-File ohnehin nicht vorhanden).
Kein Controller-Start, keine Testabschwächung, kein kostenpflichtiger Aufruf.

## Externe Blocker

Keine echten Plattform-/Provider-Zugänge, keine Live-Quoten, kein Deployment,
kein Publishing. Autonome Aktionen bleiben lokal und freigabepflichtig.

## Status

**PHASE_K4_TECHNICAL_ACCEPTANCE_COMPLETE** bei bestandenen finalen QA-Läufen.
K.5–K.8 bleiben offen; kein Commit/Push/PR/Merge.
