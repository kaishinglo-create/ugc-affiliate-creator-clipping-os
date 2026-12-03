# Phase L — atomarer Implementierungsplan

Datum: 2026-11-30T23:21:33Z · Branch `feature/phase-l` · Baseline
`20866bc02aff3fe94847d7472bfd106a65033e08`

Grundlage: `PHASE_L_INVENTORY.md`, `MASTER_ROADMAP_POST_K.md` §L,
`docs/testing/evidence/phase-l/baseline.json`. Phase K bleibt unverändert.
Dieser Plan ist die Freigabegrundlage für lokale, atomare Implementierung;
er ist kein Push-/Merge- und kein Produktionsfreigabe-Dokument.

## 0. Verbindliche Dedup- und Architekturregeln

1. Einzige Queue `src/jobs.ts`, einziger Scheduler `src/engine.ts`. Neue
   Skill-Evaluation ist synchron und deterministisch; sie erzeugt keine
   Hintergrund-Worker oder neuen Job-Typ.
2. Einzige Agent-Runtime `src/ai/agent-runtime.ts`; Skills werden von
   bestehenden Department-/Agent-Keys referenziert, nicht von einer zweiten
   Engine ausgeführt.
3. Einzige Audit-Pipeline `lib/audit.ts::writeAuditEvent`.
4. Einzige Workspace-Isolation `withWorkspaceTransaction` + RLS; jede neue
   Tabelle bekommt `ENABLE`/`FORCE RLS` und eine `current_workspace_id()`-
   Policy.
5. Keine neuen Credentials, keine neue Browser-Runtime, kein neuer MCP-
   Connector, keine neue Approval-Engine, keine zweite Analytics-Schicht.
6. `AgentDefinition.capabilities`, `OperationalPolicy`, `Insight`,
   `ImprovementTask` bleiben bestehen und werden nicht uminterpretiert.
7. Keine externen Effekte in L.1–L.4. Skills und Memory sind lokale,
   workspace-scoped Daten.
8. Free-only: keine bezahlten Embeddings/Modelle/APIs; Evaluation nutzt
   reine lokale Prüfungen (Hash, Schema, Dependency-Graph, Policy).
9. Truth-first: fehlende Daten bleiben `null`/leer mit explizitem Status;
   keine Fake-Erfolge, keine hartcodierten `AUTHORIZED`-Zustände.
10. Jedes Paket wird einzeln committet; nach jedem Paket Typecheck,
    relevante Tests, Security-Negativtests, `git diff --check`.

## 1. Paketübersicht

| Paket | Status | Ziel | Abhängigkeit |
|---|---|---|---|
| L.0 | `DONE` | Inventar, Dedup, Baseline | — |
| L.1 | `READY` | Zentrale Skill-Registry | L.0 |
| L.2 | `READY` | Skill-Versionierung + Dependencies | L.1 |
| L.3 | `READY` | Skill-Tests/Evaluation, Aktivierungsgate | L.2 |
| L.4 | `READY` | Enterprise Memory mit Provenance/Retention/ACL | L.1–L.3 (Audit-/Policy-Muster) |
| L.5 | `PLANNED` | Wissenstransfer zwischen Agenten | L.4 |
| L.6 | `PLANNED` | Replay/Decision-Simulation, keine externen Effekte | L.2, L.4, L.5 |
| L.7 | `PLANNED` | Truth-first UI | L.1–L.6 |
| L.8 | `PLANNED` | Phase-L-Abnahme | L.1–L.7 |

## 2. L.0 — Inventar und Deduplizierung (`DONE`)

- **Ziel/Nutzen:** Bestehende Infrastruktur schützen, Doppelimplementierungen
  ausschließen, messbare Baseline schaffen.
- **Vorhanden:** Post-K-Audits, 60 Prisma-Modelle, 51 Migrationen, 117 Testdateien,
  dokumentierte 446/446.
- **Fehlend:** keine.
- **Dateien:** `PHASE_L_INVENTORY.md`,
  `docs/testing/evidence/phase-l/baseline.json`.
- **Abnahme:** Baseline-SHA, sauberer Working Tree, STOP aktiv, keine
  Controller-/Supervisor-Prozesse — erfüllt und belegt.

## 3. L.1 — Zentrale Skill-Registry (`READY`)

- **Ziel/Nutzen:** Eine eindeutige, workspace-scoped Registry für
  wiederverwendbare Fähigkeiten mit stabilem Key und Definition-Payload.
- **Vorhandene Implementierung:** `AgentDefinition.capabilities` (Json),
  `DEPARTMENT_ALLOWED_TOOLS/ACTIONS`, `Insight`, `AuditEvent`.
- **Fehlende Implementierung:** `Skill`-Tabelle, CRUD-Service, Routes,
  Operator-Gate, Audit, Tests.
- **Betroffene Dateien:** `prisma/schema.prisma`,
  `prisma/migrations/20261201000000_phase_l_skill_registry/migration.sql`,
  `src/skill-registry.ts`, `src/index.ts`, `tests/skill-registry.test.ts`.
- **Datenmodell:** `Skill(id, workspaceId, key, name, description,
  capability, enabled, definition Json, createdBy, createdAt, updatedAt)`,
  `@@unique([workspaceId, key])`, `@@index([workspaceId, enabled])`,
  Relation zu `Workspace`, RLS.
- **API:** `GET /api/skills`, `POST /api/skills`, `GET /api/skills/:id`,
  `PATCH /api/skills/:id`; Schreiben nur mit `requireOperatorRole`.
- **UI:** keine (L.7).
- **Agenten:** Skills referenzieren bestehende Department-Keys; keine
  neue Agent-Engine.
- **Security:** Workspace-Scope+RLS, Operator-Rolle, key-Validierung
  (`^[a-z0-9][a-z0-9_.-]{1,63}$`), bounded Payload, `writeAuditEvent`,
  keine Secrets im Payload, fail-closed bei ungültiger Workspace-ID.
- **Tests:** Registry-CRUD, Duplicate-Key ablehnen, Cross-Workspace-Lesen
  und -Schreiben negativ, Operator-Gate, Audit-Einträge, RLS-Audit zählt
  neue Tabelle.
- **Acceptance:** jede erzeugte Skill genau einmal pro Workspace, keine
  Cross-Workspace-Sicht, 400/403/404 korrekt, Audit vorhanden.
- **Abhängigkeiten:** L.0.
- **Externe Blocker:** keine.
- **Free-only:** keine Abhängigkeit, keine externen Calls oder Modelle.

## 4. L.2 — Skill-Versionierung und Dependencies (`READY`)

- **Ziel/Nutzen:** Nachvollziehbare, unveränderliche Versionen mit
  geprüftem Dependency-Graphen; fehlerhafte Versionen können nicht aktiv
  werden.
- **Vorhanden:** `Skill` aus L.1; `ImprovementTask.reviewJson` als
  Review-Muster (keine Skill-Version).
- **Fehlend:** `SkillVersion`, Hash, Dependency-Validierung, Aktivierung.
- **Dateien:** Schema/Migration `20261201010000_phase_l_skill_versions`,
  `src/skill-versioning.ts`, `src/index.ts`,
  `tests/skill-versioning.test.ts`.
- **Datenmodell:** `SkillVersion(id, workspaceId, skillId, version Int,
  contentHash, payload Json, dependencies Json, status, createdBy,
  createdAt)`, `@@unique([workspaceId, skillId, version])`, FK
  `(workspaceId, skillId) → Skill`, RLS.
- **API:** `POST /api/skills/:id/versions`, `GET /api/skills/:id/versions`,
  `POST /api/skills/:id/versions/:version/activate`,
  `GET /api/skills/:id/dependencies`.
- **UI:** keine (L.7).
- **Agenten:** dependency keys referenzieren Skills im selben Workspace.
- **Security:** Zyklus-Erkennung, fehlende Dependencies blockieren,
  Cross-Workspace-Dependency ablehnen, Hash gegen Payload prüfen,
  Aktivierung nur nach gültiger Evaluation (ab L.3), Audit.
- **Tests:** Duplikat-Version, Zyklus, fehlende Dep, Cross-Workspace-Dep,
  Hash-Mismatch, Aktivierung, RLS/Negativtests.
- **Acceptance:** keine ungültige Version aktivierbar; jede Aktivierung
  auditiert; bestehende aktive Version bleibt bei Fehlschlag erhalten.
- **Abhängigkeiten:** L.1.
- **Externe Blocker:** keine.
- **Free-only:** Hash/Dependency-Prüfung lokal, keine Paid-Services.

## 5. L.3 — Skill-Tests und Evaluation (`READY`)

- **Ziel/Nutzen:** Automatische, reproduzierbare Bewertung einer Skill-
  Version vor Aktivierung.
- **Vorhanden:** `REQUIRED_QUALITY_GATES` aus `self-healing.ts` als Muster;
  keine Skill-Evaluation.
- **Fehlend:** `SkillEvaluation`, Evaluator, Gate in Aktivierung.
- **Dateien:** Migration `20261201020000_phase_l_skill_evaluation`,
  `src/skill-evaluation.ts`, `src/index.ts`,
  `tests/skill-evaluation.test.ts`, Anpassung `src/skill-versioning.ts`.
- **Datenmodell:** `SkillEvaluation(id, workspaceId, skillVersionId,
  outcome, score, checks Json, evidence Json, createdBy, createdAt)`,
  `@@index([workspaceId, skillVersionId, outcome])`, RLS.
- **API:** `POST /api/skills/:id/versions/:version/evaluate`,
  `GET /api/skills/:id/versions/:version/evaluation`.
- **UI:** keine (L.7).
- **Agenten:** Evaluator ist eine reine Funktion, kein Agent-Run.
- **Security:** keine Netzwerk-/Provider-/Publishing-Calls; bounded
  Payload, Zod-validierte Checks, Audit, fail-closed bei fehlenden
  Anforderungen.
- **Tests:** `passed`/`failed`, Hash-Mismatch, ungültiges Payload,
  Dependency-Auflösung, Cross-Workspace, Gate verhindert Aktivierung.
- **Acceptance:** jede aktivierte Version hat ein bestandenes Evaluation;
  negatives Evaluation verhindert Aktivierung; keine externen Effekte.
- **Abhängigkeiten:** L.2.
- **Externe Blocker:** keine.
- **Free-only:** vollständig lokal/deterministisch, keine Quoten.

## 6. L.4 — Enterprise Memory (`READY`)

- **Ziel/Nutzen:** Langfristiges, provenanzbasiertes, zugriffskontrolliertes
  Wissen mit Retention — ohne zweite Datenbank oder Analytics-Schicht.
- **Vorhanden:** `Insight`, `OperationalPolicy`, `ResearchReport`,
  `AuditEvent`, `writeAuditEvent`, `withWorkspaceTransaction`.
- **Fehlend:** `EnterpriseMemory`, Sichtbarkeit/ACL, Retention, Purge.
- **Dateien:** Migration `20261201030000_phase_l_enterprise_memory`,
  `src/enterprise-memory.ts`, `src/index.ts`,
  `tests/enterprise-memory.test.ts`.
- **Datenmodell:** `EnterpriseMemory(id, workspaceId, key, content Json,
  sourceType, sourceId, provenance Json, visibility, allowedDepartments Json,
  sensitivity, retentionUntil, supersededById, createdBy, createdAt,
  updatedAt)`, `@@unique([workspaceId, key])`, RLS, optional Self-FK.
- **API:** `GET /api/memory`, `POST /api/memory`, `GET /api/memory/:id`,
  `POST /api/memory/:id/supersede`, `GET /api/memory/retention`,
  `POST /api/memory/purge`; Schreiben/Audit nach Operator-Rolle.
- **UI:** keine (L.7).
- **Agenten:** Lesen nur mit `visibility`/`allowedDepartments` passend zum
  anfragenden Department; kein automatisches Umschreiben fremder Einträge.
- **Security:** RLS, Provenance Pflicht, Retention-Pflicht oder explizit
  `null` mit Grund, Sensitivity, ACL-Prüfung, Audit bei Lese-/Schreib-
  zugriff, Cross-Workspace-Negativtests, kein Secret-Inhalt.
- **Tests:** Provenance/ACL/Visibility, Retention-Purge, Supersede,
  Cross-Workspace, Operator-Gate, Audit, RLS-Audit.
- **Acceptance:** kein Cross-Workspace-Zugriff; jede Memory-Zeile hat
  Provenance; abgelaufene Zeilen werden nur über autorisierten Purge
  entfernt; Audit vollständig.
- **Abhängigkeiten:** L.1–L.3 (Audit-/Gate-Muster, keine direkte
  Datenabhängigkeit).
- **Externe Blocker:** keine.
- **Free-only:** keine Embeddings, keine Paid-Vektor-DB, reine PostgreSQL-
  Abfrage.

## 7. L.5 — Wissenstransfer (`PLANNED`)

- **Ziel:** Versionierte, auditierte Weitergabe von Skill-/Memory-Wissen
  zwischen Agenten desselben Workspaces.
- **Vorhanden:** `EnterpriseMemory` (L.4), `Insight`, `DelegationRecord`.
- **Fehlend:** explizite Transfer-Relation und Freigabe.
- **Geplant:** `KnowledgeTransfer`-Tabelle, Service `publish/consume`,
  keine neue Pipeline, RLS/Audit, Tests `knowledge-transfer.test.ts`.
- **Blocker:** L.4 muss abgenommen sein.

## 8. L.6 — Replay und Simulation (`PLANNED`)

- **Ziel:** Entscheidungen aus gespeicherten Versionen/Memory reproduzieren,
  ohne externe Effekte.
- **Vorhanden:** Idempotency-Replay in `orchestration.ts`,
  deterministische Uhr in `self-improving.ts`.
- **Fehlend:** Decision-Replay, Simulationsmodus, Negativeffekte-Gate.
- **Geplant:** `DecisionReplay`-Modell, Service mit injectiertem
  `provider = null`, harte Ablehnung von Provider-/Publishing-/Zahlungs-
  aufrufen, Audit, Tests `agent-replay.test.ts`.
- **Blocker:** L.2, L.4, L.5. Keine externen Effekte erlaubt.

## 9. L.7 — UI (`PLANNED`)

- **Ziel:** Truth-first Anzeige von Skills, Versionen, Evaluation, Memory,
  Transfer/Replay.
- **Vorhanden:** `public/app.js` (15 Views), bestehende Lade-/Fehlerpfade.
- **Fehlend:** eigene Ansicht(en), Statusmarkierungen, Fehler pro Datenquelle.
- **Geplant:** eine neue View `knowledge` ohne neue Tab-Duplikate; Status
  `connected/disconnected/unavailable/blocked/not verified/no data/error/
  external verification required`; keine Fake-Werte, keine harte
  `AUTHORIZED`.
- **Blocker:** L.1–L.6.

## 10. L.8 — Abnahme (`PLANNED`)

- **Ziel:** eigene, evidenzbasierte Phase-L-Abnahme.
- **Gates:** Typecheck, ESLint, Build, vollständige Vitest-Suite,
  Playwright/MECE/Frontend unverändert grün, RLS-Audit (neue Tabellen
  enthalten), Security-/Secret-Scan, neue Funktionstests, negative
  Permission-/Cross-Workspace-Tests, Crash-/Retry-Prüfung nur falls Worker
  betroffen (in L.1–L.4 nicht der Fall), 2× `qa:full`.
- **Blocker:** L.1–L.7, keine externen Zugänge nötig.

## 11. Reihenfolge und Commit-Struktur

1. Plan + Inventar + Baseline (dieser Stand, noch keine Produktivänderung).
2. L.1: Schema+Migration+Service+Routes+Tests → Commit.
3. L.2: Schema+Migration+Service+Routes+Tests → Commit.
4. L.3: Schema+Migration+Evaluator+Gate+Tests → Commit.
5. L.4: Schema+Migration+Service+Routes+Tests → Commit.
6. Danach Bewertung, ob L.5–L.8 im selben kontrollierten Durchlauf
   gestartet werden; kein Scope in spätere Phasen (M–T) ziehen.

Kein Push, kein PR und kein Merge ohne separate Freigabe. STOP bleibt aktiv.

## 12. Zwischenstand nach L.1–L.4 (2026-11-30/2026-12-01)

Status: **PHASE_L_IMPLEMENTATION_IN_PROGRESS** (nicht `LOCAL_ACCEPTANCE_COMPLETE`).

| Paket | Commit | Implementierung | Tests | Security / RLS | Grenzen / Blocker |
|---|---|---|---|---|---|
| L.1 | `6a85df3` | `Skill`-Tabelle, `src/skill-registry.ts`, `/api/skills`, 4 Routen | `tests/skill-registry.test.ts` (4) | Operator-Gate, Key-/Payload-Validierung, Secret-Feld-Ablehnung, Audit, RLS | keine UI (L.7); keine externen Effekte; kein DUPLICATE zu `AgentDefinition.capabilities` |
| L.2 | `223655b` | `SkillVersion`, Hash, Dependency-Graph, Aktivierung, `/api/skills/:id/versions*` | `tests/skill-versioning.test.ts` (5) | Zyklus-/Missing-/Cross-Workspace-Dep blockiert, Hash-Mismatch blockiert, ein ACTIVE pro Skill, Audit, RLS | Gate ohne Evaluation erst in L.3 wirksam; keine externen Blocker |
| L.3 | `85666a0` | `SkillEvaluation`, lokaler Evaluator, Aktivierungs-Guard | `tests/skill-evaluation.test.ts` (4) | 6 Checks, fail-closed, keine Provider-/Netzwerk-/Publishing-Calls, Audit, RLS | Evaluation ist strukturell, kein inhaltlicher Qualitätsrank; keine externen Blocker |
| L.4 | `78b227a` | `EnterpriseMemory`, Provenance/Retention/ACL, `/api/memory*` | `tests/enterprise-memory.test.ts` (5) | Workspace-RLS, Department-ACL, Sensitivity, future Retention, Secret-Ablehnung, Audit, Purge nur autorisiert | keine Vektorsuche, keine Crawler-Integration; L.5/6 fehlen; keine externen Blocker |

Gemessene Gates auf `feature/phase-l` nach L.4:

- Typecheck Exit 0, ESLint Exit 0, `git diff --check` sauber.
- Neue Phase-L-Tests: **18/18 in 4 Dateien**.
- Vollständige Suite: **464/464 in 121 Dateien**, Exit 0, 995,71 s, 0 Fehler.
- RLS-Audit: **59 Workspace-Tabellen, 0 Issues**, Rolle `ugc_os_app`, kein Superuser/BYPASSRLS.
- Migrationen: 55 (51 aus Phase K + 4 Phase-L-Migrationen).
- STOP aktiv, Controller/Supervisor nicht laufend, kein Push/PR/Merge.

Noch offen: L.5 Wissenstransfer, L.6 Replay/Simulation, L.7 UI, L.8 Abnahme
inklusive 2× `qa:full` und Browser-Gates. Externe Live-Verifikation,
Produktivfreigabe, 24/7 und Paid-Provider bleiben unverändert blockiert.

## 13. L.5 — Wissenstransfer (Bestimmung, nicht neu erfunden)

Laut Roadmap: „cross-agent knowledge transfer" — ein Wissenstransfer zwischen
zwei Agenten im selben Workspace, auf Basis von L.1–L.4. Nicht neu zu bauen
sind Agent-Runtime, Queue, Scheduler, Audit, RLS, Credentials, Browser, MCP,
Approval und Enterprise Memory selbst. L.5 ergänzt eine explizite,
auditierte Transferbeziehung über bestehende `EnterpriseMemory`- und
`SkillVersion`-Zeilen. Keine externen Seiteneffekte.
