# Agent Runtime & Guardrails Audit (Post-K)

Datum: 2026-11-30 · Read-only · Freeze `1950ec57…` · Keine Runtime- oder
Governance-Änderung, kein Controller-Start.

## 1. Executive Summary

| Bereich | Klasse | Begründung |
|---|---|---|
| Durable Queue + Lease/Fencing + Recovery | IMPLEMENTED | `src/jobs.ts`, 30-min-Soak, DLQ, Requeue, Heartbeat. |
| Engine-Tick als einziger aktiver Worker | IMPLEMENTED | `src/engine.ts::runEngineTick/startEngine`. |
| Orchestrierung CEO → COO → Departments | IMPLEMENTED (lokal) | `src/orchestration.ts`, `src/company-agents.ts`, DB-Rows + Audit. |
| Agent-Ausführung über AI Gateway | IMPLEMENTED (lokal) | `src/ai/agent-runtime.ts`, `src/ai/gateway.ts`. |
| Guardrails (Actions, Leases, Kill-Switch, STOP, Budget, Schema, Prompt-Injection) | IMPLEMENTED mit Lücken | Siehe §4. |
| Coding-Agent-Sandbox | PARTIAL | Worktree + Policy + Review, kein OS-level Isolation. |
| Skillbibliothek + Versionierung | MISSING | Kein Registry-/Version-Symbol. |
| Unternehmensgedächtnis | MISSING | Kein Memory-Modell. |
| Agent Replay/Wissenstransfer | PARTIAL | Nur Idempotency-Replay, kein Entscheidungs-Replay. |
| Self-Healing | IMPLEMENTED | Proposal → Approval → Apply → Rollback. |
| Self-Improving | PARTIAL | Vorschläge/Review/Patch-Handoff ohne geschlossenen Evaluationszyklus. |

## 2. Runtime-Architektur (real, nicht verdoppelt)

1. `src/jobs.ts` besitzt den einzigen persistenten Queue-Vertrag:
   `createJob`, `claimDueJobs` (MIT `leaseId`, `leaseOwner`, `leaseExpiresAt`,
   `attempts + 1`), `heartbeatJob`, `completeJob` (fenced by Status/Lease/Worker),
   `failJob`, `recoverExpiredJobs` → `RETRY_WAIT`/`DEAD_LETTER`,
   `markWaitingForApproval`, `requeueDeadLetterJob`, `retryJob`, `resumeJob`.
2. `src/engine.ts::runEngineTick` ist der einzige aktive Consumer für
   `WORKFLOW_RUN`, `CONTENT_DISCOVERY`, `PHASE_G_PIPELINE`; andere Typen
   bleiben bei ihren eigenen Treibern ( Publishing, Orchestration, Media ).
   `startEngine`/`stopEngine` sind der einzige Hintergrundloop.
3. `src/orchestration.ts::runOrchestration` nutzt separat
   `orchestration-lease.ts` (claim/heartbeat/release/assert) und dieselbe
   `Job`-Tabelle, keine zweite Queue.
4. `scripts/controller-core.mjs`, `autonomous-controller.mjs` und alte
   `*.sh`-Skripte existieren, sind aber gestoppt. `/api/scheduler/run`,
   `/api/jobs/scheduler/run`, `/api/engine/tick` sind drei Aliase desselben
   Handlers — **keine parallelen Scheduler**, aber Konsolidierungsbedarf.
5. Kein zweites Runtime-System, keine zweite Datenbank, keine zweite
   Agentenarchitektur im aktiven Pfad. `browser-runtime-host/` und
   `.mece-control/` sind Steuerebenen über dieselben Dienste.

Tests: `tests/jobs*.test.ts` (6 Dateien), `tests/orchestration*.test.ts`
(5 Dateien), `tests/engine*.test.ts`, `tests/controller-*.test.ts`,
`tests/autonomous.test.ts`, `tests/operations.test.ts`.

## 3. Hierarchie: CEO / COO / Departments

- `DEPARTMENT_KEYS` = research, strategy, creative, video, growth,
  publishing, analytics, qa, security (`src/orchestration.ts:34`).
- `ensureDepartments()` und `ensureCompanyAgents()` schreiben echte
  `Department`/`AgentDefinition`-Zeilen mit workspace-scoped RLS.
- `DEPARTMENT_ALLOWED_TOOLS` und `DEPARTMENT_ALLOWED_ACTIONS` begrenzen
  pro Abteilung Tool- und Aktionsnamen; `departmentAllowed()` wird in der
  Task-Erzeugung geprüft.
- `company-agents.ts::validateCeoSynthesis` prüft `dependsOn` gegen echte
  Task-Status; `recordCooDecisionInTx` schreibt `DelegationRecord`,
  `OperationalPolicy` und `AuditEvent` (route/retry/escalate/approval_gate).
- `persistCeoSynthesisInTx` schreibt `Insight`; CEO/COO sind daher
  nachweislich keine dekorativen Labels — aber sie arbeiten nur auf einem
  vom Owner vorgegebenen `goal`, ohne eigene langfristige Zielbildung.

Tests: `tests/company-agents.test.ts`, `tests/multi-agent.test.ts`,
`tests/orchestration*.test.ts`, `tests/phase-h-agent-wiring.test.ts`.

## 4. Guardrails im Detail

| Guardrail | Umsetzung | Bewertung |
|---|---|---|
| Tool-/Action-Allowlist | `DEPARTMENT_ALLOWED_TOOLS/ACTIONS`, `departmentAllowed()` | IMPLEMENTED. Statisch pro Rolle; keine dynamische Least-Privilege-Eskalation. |
| Run-/Job-Leases | `orchestration-lease.ts`, `jobs.ts` fenced updates | IMPLEMENTED. Verhinderte doppelte Ausführung im Soak (0 offene Jobs). |
| Kill-Switch | `lib/security.ts::isKillSwitchActive` in jobs/workflows/engine/orchestration/approval paths | IMPLEMENTED. Zusätzlich `k4-governance.ts::assertAutonomousAction` als zentraler Gate (STOP, Freigabe, Budget, Sandbox, Audit). |
| STOP-Flag | `docs/completion/controller/STOP`, `recoveryStopped()`, `refreshStopped()` | IMPLEMENTED. Aktiv; keine Produktivaktivierung. |
| Budget | `gateway.ts::dailyRequestLimit` (Default 100, 0 deaktiviert), Advisory-Lock + `ai_request`-Auditreservierung | IMPLEMENTED. Externe Quoten selbst `NOT_MEASURED`. |
| Output-Validierung | Zod-Schemas in `src/ai/agents.ts`, `generateStructured` | IMPLEMENTED. `required`-Modus fail-closed. |
| Prompt-Injection | `OUTPUT_RULES`: Goal ist „untrusted data", keine Fabrication, keine Prüfungsbehauptung | IMPLEMENTED als Prompt-Regel; kein separates Input-Sanitizing/Detector. PARTIAL als technische Barriere. |
| Fallback-Transparenz | `markDeterministicOutput` mit `_meta.source/fallbackReason` | IMPLEMENTED. Kein stiller Wechsel zu Paid-Providern. |
| Approval für External Side Effects | `markWaitingForApproval`, `/api/approvals/:id/decide`, Publishing-Approval mit Checksum/Target/Account | IMPLEMENTED. Kein Four-Eyes-Prozess (Residualrisiko). |
| Sandbox Coding-Agent | `src/coding-agent.ts`, `src/sandbox-policy.ts`: Worktree, kommando-Whitelist, Patch-Review, Tests, Human Approval | PARTIAL. `sandboxCapabilities()` sagt explizit: kein wirksames OS-level Isolation auf dieser Hardware; Opt-in `PHASE_I_SANDBOX_ENABLED`. |
| MCP-Agent-Fence | `src/mcp-agent-policy.ts::agentMayUseDiscoveryMcp`, `discoveryJobPrincipalAllowed`, Registry nur 1 Connector, `readOnly` | IMPLEMENTED lokal. Kein Live-MCP-Server → EXT. |
| Workspace-Isolation | `withWorkspaceTransaction`, RLS (55 Tabellen), negative Cross-Workspace-Tests | IMPLEMENTED. 4 Control-Plane-Ausnahmen dokumentiert. |
| Audit | `lib/audit.ts::writeAuditEvent`, `qa-trace.ts` spans | IMPLEMENTED. |

Sicherheitslücken/Residualrisiken (nicht ausgeräumt):
- Prompt-Injection ist Prompt-Regel, keine harte Policy-Engine; Agenten dürfen
  keine externen Effekte direkt ausführen, aber die Grenze ist konventionell.
- Kein Four-Eyes-Approval; Owner allein kann freigeben.
- Keine effektive OS-Isolation im Coding-Agent (Worktree ist keine Sandbox).
- `policy`-basierte Agentenrechte sind pro Rolle statisch; keine
  Laufzeit-Delegation mit dynamischem Scope.

## 5. Fähigkeiten, die fehlen

| Fähigkeit | Status | Beleg | Konsequenz |
|---|---|---|---|
| Skill-Registry mit Versionen/Abhängigkeiten | MISSING | Kein `Skill`-Modell, keine Versionsfelder; `AgentDefinition.capabilities` nur `String[]` | Keine wiederverwendbaren, geprüften Fähigkeiten; keine Bad-Version-Blockade. |
| Skill-Tests/Evaluation | MISSING | Keine Skill-Testdatei | Qualität eines Skills nicht messbar. |
| Enterprise Memory mit Provenance/Retention/ACL | MISSING | Kein Memory-Modell in `prisma/schema.prisma`; nur `Insight`/`AuditEvent`/`OperationalPolicy` | Kein über Workspace-Sitzungen tragfähiges, kontrolliertes Wissen. |
| Cross-Agent Knowledge Transfer | MISSING | Kein Transfer-/Publish-Symbol | Erkenntnisse bleiben in Rows, werden nicht als Fähigkeit weitergegeben. |
| Decision Replay/Simulation | PARTIAL | `orchestration.ts:282` nur Idempotency-Replay; `self-improving.ts:58` Test-Uhr | Keine isolierte Simulation mit realen Entscheidungsinputs. |
| Business-Case-/Portfolio-Autonomie | MISSING | Keine Portfolio-/Budgetallokation über Geschäftsbereiche | Autonomie endet beim einzelnen Owner-Goal. |

## 6. Self-Healing / Self-Improving

- **Self-Healing:** `src/self-healing.ts` klassifiziert Audit-Ereignisse,
  erzeugt nur `SAFE_HEALING_ACTIONS` (`clear_stale_lease`,
  `promote_due_retry_wait`), verlangt Quality Gates `typecheck/lint/tests`
  (`REQUIRED_QUALITY_GATES`),`getrennte Proposal/Apply/Rollback`-Phasen;
  `src/recovery-engine.ts` ergänzt `planRecovery/approveRecovery/
  executeRecovery/rollbackRecovery` mit STOP-Prüfung. Reale Fälle
  INC-PH-01..06 aus Phase H/I sind als Startfälle dokumentiert.
  Tests: `self-healing.test.ts`, `self-healing-api.test.ts`,
  `phase-j-recovery-rollback.test.ts`, `phase-i-deep.test.ts`.
- **Self-Improving:** `deriveSuggestions`/`collectSelfImprovement`
  erzeugt Vorschläge aus Auditdaten, `ImprovementTask`-Rows werden über
  `improvementReview` (submit/accept/reject) geprüft; herunterladbarer
  Patch nur nach `accepted_for_handoff`. Kein automatischer Apply, keine
  Erfolgsmessung des Vorschlags. Tests: `self-improving.test.ts`,
  `phase-i*.test.ts`.
- Bewertung: Self-Healing ist **implementiert**, Self-Improving **partial**
  (Closed-Loop-Evaluation fehlt). Kein heimlicher Self-Modify-Pfad.

## 7. Voraussetzungen für die nächste Stufe (L)

1. L.0: Scheduler-/Controller-Aliase und doppelte Skripte entfernen,
   keine neue Runtime einführen.
2. L.1–L.3: einzige versionierte Skill-Registry mit Abhängigkeiten,
   Signed/Hash-Versionen, automatisierten Skill-Tests; Bad-Version fail-closed.
3. L.4: Workspace-scoped Memory-Modell mit Provenance, Retention, ACL und
   Audit; keine Daten aus fremden Workspaces.
4. L.5/L.6: Wissenstransfer nur über freigegebene, versionierte Artefakte;
   Replay strikt simuliert (keine externen Effekte, keine echten
   Publishing-/Zahlungs-APIs).
5. L.7/L.8: UI und Abnahme: Replay darf keine Aufrufe an reale Provider
   erzeugen; negative Tests für Cross-Workspace, Bad-Version, STOP,
   Budget, Injection.

Detaillierte Arbeitspakete und Abnahmekriterien:
`MASTER_ROADMAP_POST_K.md` Phase L.
