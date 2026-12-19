# UGC Affiliate Creator Clipping OS

**Status (2026-12-19, local audit baseline):** Local-first Entwicklungsstand. **Keine Produktionsfreigabe.** STOP/Kill-Switch bleibt aktiv. FREE_ONLY ist Default.

## Was das Projekt ist
**UGC Affiliate Creator Clipping OS** ist eine lokal ausgerichtete Plattform für Content-Produktion, Clipping, Affiliate-/Creator-Auswertung und kontrollierte Automatisierung. Sie verbindet vier Geschäftsbereiche über gemeinsame Contracts (Job-Queue, Medienverarbeitung, Freigaben, Audit, Workspace-Isolation).

## Vier Geschäftsbereiche (kanonisch, keine fünfte Architektur)
| Bereich | Geplanter/umgesetzter Kernworkflow | Status |
| --- | --- | --- |
| **UGC Affiliate** | Angebote/Zielgruppen recherchieren → Kampagnen/Links/Content vorbereiten → Freigabe → Ergebnisse auswerten | **IMPLEMENTED_UNVERIFIED** (API/Routes/Financial-Engine vorhanden; E2E/Gates nicht frisch auf kanonischem Stand) |
| **Creator Revenue** | Kanäle/Marken verwalten → Content planen → Freigabe → Kennzahlen/Erlöse auswerten | **PARTIALLY_IMPLEMENTED** (CRUD/Routes vorhanden; E2E-Tiefe offen) |
| **Clipping Studio** | Quelle importieren → transkribieren/segmentieren → Clips/Untertitel/Thumbnails/Export → Review/Freigabe | **IMPLEMENTED_UNVERIFIED** (FFmpeg/Phase-G/Media-Code vorhanden; Runtime/E2E unverified). Paid Clipping bleibt Teil des Clipping Studios. |
| **Amazon KDP** | Recherche → Manuskript/Cover/Metadaten → QA → Exportpaket → Freigabe | **NOT_IMPLEMENTED / BLOCKED** (kein `/api/kdp`-Endpunkt im aktuellen Stand; Owner-Scope-Entscheid offen) |

## Shared Production Engine (Zielarchitektur)
Gemeinsame Adapter-Verträge für lokale/externe Engines: Capabilities, Job Request, Cost Estimate, Reservation, Submit, Status, Cancel, Asset Manifest, Validation, Settlement, Recovery.
- **FFmpeg/ffprobe:** Code vorhanden (**IMPLEMENTED_UNVERIFIED**, Runtime nicht frisch verifiziert).
- **Whisper/Transkription:** Adapter/Code vorhanden (**IMPLEMENTED_UNVERIFIED**).
- **Agnes:** Adapter/UI/Routes vorhanden, loopback-only, default disabled (**PARTIALLY_IMPLEMENTED / BLOCKED**; Runtime/RLS/Legal offen).
- **Remotion:** Render-Worker/Routes vorhanden (**IMPLEMENTED_UNVERIFIED / BLOCKED** für Aktivierung/Lizenz/Provenance).
- **ClipForge:** Adapter vorhanden, separater Service (**ADAPTER_IMPLEMENTED / BLOCKED** Runtime).
- **HyperFrames:** Worktrees vorhanden, nicht im kanonischen Mainline-Stand integriert (**NOT_IN_MAINLINE**).

## Bidirektionales MCP-Gateway / Smart Setup (Roadmap)
- **PLANNED/BLOCKED:** Universal MCP Protocol Core, Security/Capability Registry, Northbound read-only MCP, Southbound Provider-Adapter, Smart Setup 3.0, Provider-Katalog.
- Bestehende Smart-Setup-Artefakte/Worktrees vorhanden; kanonische Integration unklar.

## Governance & Sicherheit
- **STOP/Kill-Switch:** aktiv (Fail-Closed). Vollständige Caller/Race-Matrix braucht frischen Reproof.
- **FREE_ONLY:** Default. `HYBRID_BUDGET` nur mit separater Owner-Freigabe.
- **Owner Approval:** erforderlich für side effects / Live-Aktionen / Produktionsfreigabe.
- **Keine Live-Provider-Aktionen/Publishes/Deployments/Prod-DB-Mutationen** ohne separate Freigabe.
- **Keine Secrets** in Frontend/Logs/Artefakten.

## Aktueller technischer Status (evidence-basiert)
- **VERIFIED (dieser Audit-Lauf):** Prisma validate EXIT 0 (2 Warnungen). Git/Worktree/Dirty-Overlay inventarisiert.
- **NOT COMPLETED:** Typecheck `tsc --noEmit` Timeout 120s (Umgebungs-/Lastgrenze).
- **NOT RUN:** Build/Full-Suite/Browser-E2E/DB-RLS-non-superuser/Runtime-Smokes.
- **Baseline:** Branch `feature/dashboard-pixel-perfect-reference@5e8f8a4`, origin/main `6611ffe` (289 Commits ahead), 54 modified / 5277 untracked, 12 Stashes, master11-final-closure Worktree dirty.

## Bekannte Blocker (Top)
- Kanonischer Integrationskandidat nicht eindeutig (dirty overlays + mehrere Worktrees).
- DB-Migrationsdrift / isolierte Test-DB nicht autorisiert / RLS-Reproof offen.
- STOP Full-Matrix nicht frisch verifiziert.
- KDP nicht implementiert.
- Agnes/HyperFrames/Remotion/ClipForge Runtime/Lizenz/Integration teils blockiert.
- Externer 2TB-Backup-Datenträger nicht gemountet (BACKUP_DESTINATION_BLOCKED).

## Installation & lokale Entwicklung
Voraussetzungen: Node 22+, PostgreSQL, FFmpeg/ffprobe (für Medienpfade), optionale lokale Tools je Runtime.

```bash
npm install
# .env lokal setzen (keine Secrets committen): DATABASE_URL, SESSION_JWT_SECRET (>=32)
npm run dev
```

Nützliche Checks (lokal, evidence-basiert ausführen):
```bash
node node_modules/prisma/build/index.js validate
node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json
npm test
npm run build
```

## Roadmap & Evidence
- Master Roadmap 4.0: [docs/roadmap/MASTER-ROADMAP-FINAL.md](docs/roadmap/MASTER-ROADMAP-FINAL.md)
- Execution Queue: [docs/roadmap/EXECUTION-QUEUE.json](docs/roadmap/EXECUTION-QUEUE.json)
- Acceptance Register: [docs/roadmap/ACCEPTANCE-REGISTER.json](docs/roadmap/ACCEPTANCE-REGISTER.json)
- Provider Catalog: [docs/roadmap/PROVIDER-CATALOG.json](docs/roadmap/PROVIDER-CATALOG.json)
- Dependency Matrix: [docs/roadmap/DEPENDENCY-MATRIX.md](docs/roadmap/DEPENDENCY-MATRIX.md)
- Owner Decisions: [docs/roadmap/OWNER-DECISIONS.md](docs/roadmap/OWNER-DECISIONS.md)
- Deep Audit: [audit/master-deep-audit/00-EXECUTIVE-SUMMARY.md](audit/master-deep-audit/00-EXECUTIVE-SUMMARY.md)
- FINAL-01 Evidence: [audit/final-01/ACCEPTANCE.md](audit/final-01/ACCEPTANCE.md)

## Nächster ausführbarer Auftrag
**FINAL-01 / INT-001:** Owner-Entscheid für kanonischen Integrationskandidaten (empfohlen: frischer Worktree von `origin/main@6611ffe`) + Reconcile-Plan für Dirty-Overlays. Danach INT-002 (master11 Reservation-Delta) sichern/portieren. Keine Feature-Arbeit, kein Merge ohne Freigabe.
