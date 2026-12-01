# Phase L — lokale Gesamtabnahme

Datum: 2026-12-01 · Branch `feature/phase-l` · HEAD `f8f9263731d1e04bc1f3807a4fbf8aed59c2eed4`
Basis: `main`/`origin/main` `20866bc02aff3fe94847d7472bfd106a65033e08`

**Status: PHASE_L_LOCAL_ACCEPTANCE_COMPLETE** (lokal technisch abgenommen).
Keine Produktionsfreigabe, kein Push/PR/Merge, kein Deployment, kein
Publishing, kein Paid-Provider, kein 24/7-Betrieb, STOP bleibt aktiv.

## 1. Scope

Phase L = Agent Skill & Knowledge Ecosystem gemäß
`MASTER_ROADMAP_POST_K.md` §L und `PHASE_L_IMPLEMENTATION_PLAN.md`:
Skill-Registry, Versionierung/Dependencies, Skill-Tests/Evaluation,
Enterprise Memory, Wissenstransfer, Decision Replay/Simulation, truth-first UI
und lokale Abnahme. Keine Funktionen aus M–T wurden vorgezogen. Phasen K und
früher blieben unverändert.

## 2. Arbeitspakete

| Paket | Status | Commit | Implementierung | Tests |
|---|---|---|---|---|
| L.0 | DONE | `f59f600` | `PHASE_L_INVENTORY.md`, `PHASE_L_IMPLEMENTATION_PLAN.md`, Baseline | Baseline-Evidenz |
| L.1 | DONE | `6a85df3` | `Skill`, `src/skill-registry.ts`, `/api/skills*(4 Routen)` | `tests/skill-registry.test.ts` (4) |
| L.2 | DONE | `223655b` | `SkillVersion`, Hash, Dependency-Graph, `/api/skills/:id/versions*` | `tests/skill-versioning.test.ts` (5) |
| L.3 | DONE | `85666a0` | `SkillEvaluation`, 6 lokale Checks, Aktivierungs-Guard | `tests/skill-evaluation.test.ts` (4) |
| L.4 | DONE | `78b227a` | `EnterpriseMemory`, Provenance/Retention/ACL, `/api/memory*` | `tests/enterprise-memory.test.ts` (5) |
| L.5 | DONE | `dd8015f` | `KnowledgeTransfer` per Referenz, `/api/knowledge-transfers*` | `tests/knowledge-transfer.test.ts` (4) |
| L.6 | DONE | `66050e3` | `DecisionReplay`, Replay/Simulation, `/api/replays*` | `tests/decision-replay.test.ts` (4) |
| L.7 | DONE | `f8f9263` | `knowledgePanel()` im bestehenden Agent-Control-Tab, keine neue Navigation | `tests/frontend-controls.test.ts` (2 neue) |
| L.8 | DONE | dieses Dokument | Abnahme, Freeze, Status | alle Gates unten |

Zwischendokumentation: `886e3c2` (L.1–L.4, vollständige Suite 464/464).

## 3. Tatsächlich implementierte Komponenten

### Skills (L.1–L.3)

- `Skill`: eindeutiger `key` pro Workspace, `capability`, `definition` (Json,
  32 KB begrenzt), Operator-CRUD, Audit, RLS. Secret-artige Felder werden
  abgelehnt. `AgentDefinition.capabilities` bleibt unverändert — keine
  Doppelimplementierung.
- `SkillVersion`: fortlaufende Version, SHA-256 über kanonisches Payload/
  Dependencies, `@@unique([workspaceId,skillId,version])`, ein `ACTIVE` pro
  Skill. Fehlende, zyklische oder workspacefremde Dependencies und
  Hash-Mismatch werden abgelehnt.
- `SkillEvaluation`: 6 rein lokale Checks (`hash_valid`, `payload_bounded`,
  `no_secret_fields`, `no_external_effects`, `capability_registered` gegen
  `DEPARTMENT_KEYS`, `dependencies_resolved`). Aktivierung ist nur mit
  neuester bestandener Evaluation möglich; kein Provider-/Netzwerk-/Publishing-
  Call im Evaluator.

### Enterprise Memory (L.4)

- `EnterpriseMemory`: Provenance Pflichtfeld, `sourceType/sourceId`,
  `visibility` (`workspace`/`department`), `allowedDepartments` gegen
  `DEPARTMENT_KEYS`, `sensitivity`, zukünftiges `retentionUntil`,
  Supersession, Audit bei Record/Query/Read/Deny/Purge.
- Inhalte sind auf 64 KB begrenzt und werden auf Secret-Felder geprüft.
- Purge entfernt ausschließlich abgelaufene Zeilen über autorisierten Pfad.
- Kein Vektorstore, keine zweite Datenbank, kein externer Embedding-Dienst.

### Wissenstransfer (L.5)

- `KnowledgeTransfer` referenziert bestehende `EnterpriseMemory`-/
  `SkillVersion`-Zeilen; keine Kopie von Wissen, kein zweites Memory-System.
- Agent-Keys aus `AGENT_KEYS`, Ziel-Department aus `DEPARTMENT_KEYS`,
  Sichtbarkeitsprüfung über `memoryVisible()`, Revalidierung bei der
  Entscheidung, `_proposed → accepted|rejected`, Konflikt bei zweiter
  Entscheidung, Kill-Switch-Prüfung, Audit.

### Replay/Simulation (L.6)

- `DecisionReplay` projiziert gespeicherte `OrchestrationRun`-/`Task`-Zeilen
  oder explizite, begrenzte Task-Listen durch den bestehenden puren
  `validateCeoSynthesis`. Keine Jobs, keine Provider-, Fetch-, Browser-,
  Publishing- oder Zahlungsaufrufe (im Test mit stubbed `fetch` belegt).
- Simulation ist deterministisch (stabiler Hash; `checkedAt` aus der
  Validierung wird für den Hash entfernt). Kill-Switch und RLS gelten.

### UI (L.7)

- Neues `knowledgePanel()` im vorhandenen `agents`-View; **kein** neuer
  Nav-Tab (`frontend-acceptance` prüft weiterhin exakt 15 Tabs).
- Pro Datenquelle explizite Zustände: `connected`, `no data`, `error`.
- Fester Hinweis: `not verified`, `external verification required`,
  `no publishing`, `no paid provider`.
- Fehler werden als Fehler angezeigt, nicht als leere Erfolgsliste.

## 4. Datenbank

- Migrationen gesamt: **57** (51 aus Phase K + 6 Phase-L-Migrationen):
  `20261201000000_phase_l_skill_registry`,
  `20261201010000_phase_l_skill_versions`,
  `20261201020000_phase_l_skill_evaluation`,
  `20261201030000_phase_l_enterprise_memory`,
  `20261201040000_phase_l_knowledge_transfer`,
  `20261201050000_phase_l_decision_replay`.
- Neue Tabellen: `Skill`, `SkillVersion`, `SkillEvaluation`,
  `EnterpriseMemory`, `KnowledgeTransfer`, `DecisionReplay`.
- Alle haben `workspaceId`, FK zu `Workspace`, `ENABLE/FORCE RLS` und Policy
  `current_workspace_id()`. Composite-FKs verhindern workspaceübergreifende
  Referenzen bei Versionen/Transfers. Unique Constraints:
  `Skill(workspaceId,key)`, `SkillVersion(workspaceId,skillId,version)`,
  `EnterpriseMemory(workspaceId,key)`, `KnowledgeTransfer(workspaceId,key)`,
  `DecisionReplay(workspaceId,key)`. Indizes für Status/Visibility/Retention/
  Ziel-Agent.
- RLS-Audit final: **61 Workspace-Tabellen / 0 Issues**, Rolle `ugc_os_app`,
  `superuser=false`, `bypassrls=false`. Cross-Workspace-Negativtests in allen
  sechs Phase-L-Testdateien.

## 5. Gates

| Gate | Ergebnis |
|---|---|
| Typecheck | Exit 0 |
| ESLint | Exit 0 |
| Build (inkl. `src/generated`-Kopie) | Exit 0 |
| Vitest vollständig | **474/474 in 123 Dateien**, Exit 0, 0 failed, 0 skipped, 1033,24 s |
| Neue Phase-L-Tests | **28/28 in 7 Dateien** |
| Playwright E2E | **9/9**, Exit 0 |
| MECE-Browsercheck | **30/30**, Exit 0 |
| Frontend-Tab-Abnahme | **23/23**, Exit 0, weiterhin 15 Tabs |
| Medienregression | PASS, Exit 0 |
| RLS-Audit | **61 Tabellen / 0 Issues** |
| Security-/Paid-Scan | **594 Dateien, 3 Werte, 0 Findings**, kein getracktes `.env`, keine Paid-Deps/-Endpunkte |
| `qa:full` #1 | `qa-full-2026-12-01T01-10-57-973Z-105724`: 474/474, Exit 0, Watchdog aus, 984,15 s |
| `qa:full` #2 | `qa-full-2026-12-01T01-27-58-174Z-109029`: 474/474, Exit 0, Watchdog aus, 920,02 s |
| `git diff --check` | sauber |

Beide `qa:full`-Läufe nutzten frisch provisionierte, isolierte PostgreSQL-
Instanzen und denselben Phase-L-Stand (HEAD `f8f9263…`).

## 6. Security-Abschluss

- Workspace-Isolation über `withWorkspaceTransaction` + RLS in allen neuen
  Tabellen; negative Cross-Workspace-Tests in Registry, Versionierung,
  Evaluation, Memory, Transfer und Replay.
- Principal/Role: Schreibroutern erfordern `requireOperatorRole`; Leserouten
  erfordern gültige Membership.
- Audit: alle neuen Aktionen über `lib/audit.ts::writeAuditEvent`; keine
  zweite Audit-Pipeline.
- Governance: Kill-Switch-Prüfung in Transfer/Replay; STOP-Datei unverändert;
  Lease/Fence nicht verändert, da keine Agent-Ausführung oder Queue neuen
  Typs eingeführt wurde; Queue/DLQ/Retry aus Phase K unverändert.
- Keine zweiten Systeme: keine neue Runtime, Queue, Scheduler, Credential-
  Verwaltung, Browser-Runtime, MCP-Architektur oder Approval-Engine.
- Secrets werden in Payloads/Inhalten abgelehnt; Redaction läuft über
  bestehendes `lib/redaction.ts`.

## 7. Source Freeze

`docs/testing/evidence/phase-l/source-freeze-l-acceptance.json`

- Branch `feature/phase-l`, HEAD `f8f9263731d1e04bc1f3807a4fbf8aed59c2eed4`
- 323 Dateien, Hash
  `373ff469c8a92ea585be7dbbf97397f5d3daa5ea3a8897a20c3f1037a1c30772`
- Reproduzierbar erneut geprüft: Hash, Dateianzahl und HEAD identisch.
- Nach dem Freeze dürfen unter diesem Nachweis keine Codeänderungen mehr
  erfolgen; jede Änderung erfordert Re-Freeze und betroffene Gates erneut.

## 8. Grenzen und Blocker

- `CODE_BLOCKED`: keine für L.1–L.8.
- `EXTERNAL_BLOCKED`: echte OAuth-/Plattformverifikation, Publishing,
  Creator-Revenue-Live-Daten, API Anything live, KDP, Hosting.
- `HARDWARE_BLOCKED`: Wake-on-LAN, Firmware-Power-Loss, Thermik, garantierte
  Uptime.
- `NOT_VERIFIED`: externe Live-Verifikation, 24/7-Betrieb.
- `NOT_MEASURED`:Provider-Quoten/Kosten, reales Betriebs-RPO/RTO.
- `APPROVAL_PENDING`: Push/PR/Merge von Phase L, Produktivfreigabe.
- Nicht implementiert und späteren Phasen vorbehalten: M (Creator Revenue/
  Brand/Community/Sponsoring), N (Medienbibliothek/Avatare/Dubbing),
  O (P&L/Forecast), P (GPU/Hardware), Q (Mobile/PWA), R (KDP), S, T.

## 9. Git und Governance-Endzustand

- Branch `feature/phase-l`, HEAD `f8f9263…`, Working Tree sauber,
  `git diff --check` sauber.
- Kein Push, kein PR, kein Merge, kein direkter Push auf `main`.
- `docs/completion/controller/STOP` aktiv; Controller und Supervisor nicht
  laufend; `ugc`/`control` gestoppt; Browser-Dienst :3200 unverändert.
- Kein Deployment, kein Publishing, keine externen Live-Aktionen, keine
  kostenpflichtigen Provider, keine 24/7-Aktivierung, keine Produktionsfreigabe.

**Ergebnis: PHASE_L_LOCAL_ACCEPTANCE_COMPLETE** — lokal technisch abgenommen;
GitHub-Integration und Produktivfreigabe bleiben separate, nicht genehmigte
Schritte.
