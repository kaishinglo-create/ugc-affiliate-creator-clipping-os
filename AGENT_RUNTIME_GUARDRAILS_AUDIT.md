# Agent Runtime & Guardrails Audit (Post-K / Phase-L-Stand)

Datum: 2026-12-02 · Read-only · Branch `feature/phase-l`, HEAD `d89b853…` ·
Freeze `373ff469…` (323 Dateien, Code unverändert seit `f8f9263…`).
Keine Runtime- oder Governance-Änderung, kein Controller-Start,
kein Paid-Provider. `docs/completion/controller/STOP` bleibt aktiv.

**Stand 2026-12-03:** Das Post-L-Reparaturpaket (uncommitted, HEAD
`1b50efa…`) hat die unten als PARTIAL bewerten Guardrails-/STOP-/Budget-
Befunde behoben — Details und Nachweise in §9; die Klassen unten bleiben die
Dokumentation des Audit-Stands vom 2026-12-02.

## 1. Executive Summary

| Bereich | Klasse | Begründung |
|---|---|---|
| Durable Queue + Lease/Fencing + Recovery | IMPLEMENTED | `src/jobs.ts`, 30-min-Soak (6.863/7.556), DLQ, Requeue. |
| Engine-Tick als einziger aktiver In-Prozess-Consumer | IMPLEMENTED / PART | `src/engine.ts::runEngineTick`; prüft DB-Kill-Switch, nicht STOP-Datei. |
| Orchestrierung CEO → COO → Departments | PARTIAL | Reale DB-Rows, aber code-fester 12-Task-DAG; kein dynamisches Rollen-Reasoning. |
| Agent-Ausführung über AI Gateway | IMPLEMENTED | `src/ai/agent-runtime.ts`, `src/ai/gateway.ts`, gelabelte Fallbacks. |
| Guardrails (Leases, Kill-Switch, STOP, Budget, Schema) | PARTIAL | Zentraler K4-Gate existiert, ist aber nur ein API-Check; STOP ist kein globaler Stopp; zwei Budgets. |
| Skillbibliothek + Versionierung + Evaluation (Phase L) | PARTIAL | Registry/Hash/Deps/Evaluation real, aber ohne Laufzeitkonsument; Evaluation prüft Feldnamen. |
| Enterprise Memory / Transfer / Replay (Phase L) | PARTIAL | Storage/API/Audit real; ACL aus Query; keine Konsumenten; Replay = CEO-Validator. |
| Self-Healing | PARTIAL | Proposal/Apply/Rollback-Bausteine, aber `applyHealing` ohne Produktionsaufrufer. |
| Self-Improving | PARTIAL | Advisory + Review; `refreshImprovements()` erzeugt 0 Tasks (Field-Mismatch). |
| Free-only im Runtime-Pfad | PARTIAL / EXTERNAL_BLOCKED | Keine Paid-SDKs, aber Ollama-Cloud-Endpoint mit Key; Free-Allowlist nicht im Gateway. |

## 2. Runtime-Architektur (real, nicht verdoppelt)

1. `src/jobs.ts` besitzt den einzigen persistenten Queue-Vertrag:
   `createJob`, `claimDueJobs` (Lease/Fencing), `heartbeatJob`,
   `completeJob`, `failJob`, `recoverExpiredJobs` → `RETRY_WAIT`/`DEAD_LETTER`,
   `markWaitingForApproval`, `requeueDeadLetterJob`, `retryJob`, `resumeJob`.
2. `src/engine.ts::runEngineTick` ist der einzige aktive In-Prozess-Consumer
   für `WORKFLOW_RUN`, `CONTENT_DISCOVERY`, `PHASE_G_PIPELINE`, `PUBLISHING`.
   `startEngine`/`stopEngine` (`src/index.ts:4457-4480`) ist der einzige
   Hintergrundloop.
3. `src/orchestration.ts` nutzt `orchestration-lease.ts` und dieselbe
   `Job`-Tabelle; keine zweite Queue.
4. `scripts/controller-core.mjs`, `autonomous-controller.mjs`,
   `controller-watchdog*.sh` und alte `*.sh`-Skripte sind gestoppt; der
   Controller-Journal ist ein zweites Queue-Konzept, aber inaktiv.
5. Phase L hat **keine** neue Runtime, Queue, Scheduler, Credential-,
   Memory- oder Audit-Architektur eingeführt: sechs neue Prisma-Modelle im
   selben Workspace-/RLS-Modell, sechs neue `src`-Module, bestehende
   `lib/audit.ts`-Pipeline.
6. Duplikate/Konsolidierungsschuld: drei Scheduler-Alias-Routen
   (`src/index.ts:2476,2483,2498`), sieben `runSchedulerOnce`-Aliase
   (`src/jobs.ts:829-855`), zwei AI-HTTP-Pfade (`src/ai/provider.ts` vs
   `src/ollama.ts`) mit zwei Budgets, `AgentTask` vs `OrchestrationTask`,
   drei Agent-Registries (`AGENT_KEYS` 10, `DEPARTMENT_KEYS` 9,
   seeding `AgentDefinition` 11). Kein aktiver Parallelbetrieb.

Tests: `tests/jobs*.test.ts` (6 Dateien), `tests/engine*.test.ts`,
`tests/orchestration*.test.ts` (5), `tests/controller-*.test.ts`,
`tests/ai-gateway.test.ts` (19), `tests/k7-free-only.test.ts` (8).

## 3. Hierarchie: CEO / COO / Departments

- `DEPARTMENT_KEYS` = research, strategy, creative, video, growth,
  publishing, analytics, qa, security (`src/orchestration.ts:34`).
- `ensureDepartments()`/`ensureCompanyAgents()` schreiben echte
  `Department`/`AgentDefinition`-Zeilen mit RLS; `AGENT_KEYS` (10) ist eine
  zweite, statische Registry (`src/ai/agents.ts:3-14`).
- `DEPARTMENT_ALLOWED_TOOLS/ACTIONS` und `departmentAllowed()` sind
  statische Labels; die einzige echte Laufzeitprüfung betrifft MCP-Discovery
  (`src/mcp-agent-policy.ts:1-15`).
- `src/company-agents.ts:47-76` validiert CEO-Synthese als reinen
  Success-Check gegen `dependsOn`; `:79-147` persistiert COO-Entscheidungen
  (`DelegationRecord`, `OperationalPolicy`, `Insight`, `AuditEvent`).
- Der 12-Task-DAG ist in `src/orchestration.ts:304-345` fix codiert. Es gibt
  keine eigene Zielgenerierung, keine dynamische Delegation, keine
  Portfolio-/Budgetverteilung.

Fazit: **nicht dekorativ, aber auch nicht autonom urteilend** — eine
persistierte, auditierte Ablaufmaschine mit Owner-Vorgabe.

Tests: `tests/company-agents.test.ts` (2), `tests/orchestration.test.ts` (4),
`tests/phase-i-deep.test.ts` (7), `tests/phase-h-agent-wiring.test.ts` (2).

## 4. Guardrails im Detail

| Guardrail | Umsetzung | Bewertung |
|---|---|---|
| Tool-/Action-Allowlist | `DEPARTMENT_ALLOWED_TOOLS/ACTIONS`, `departmentAllowed()` | PARTIAL: statisch, nur MCP echt geprüft. |
| Run-/Job-Leases | `orchestration-lease.ts`, fenced Updates in `jobs.ts` | IMPLEMENTED: 0 offene Jobs im Soak. |
| Kill-Switch (DB) | `lib/security.ts:9-13`, in engine/orchestration/workflows/discovery/publishing geprüft | IMPLEMENTED. |
| STOP-Datei | `docs/completion/controller/STOP`; `recoveryStopped()` `src/recovery-engine.ts:78-83`; `k4-governance.ts:37` | PARTIAL: wirkt in Recovery/K4/Improvement, **nicht** in `engine.ts`/`orchestration.ts`. Zwei getrennte Mechanismen. |
| Zentraler K4-Gate | `src/k4-governance.ts:23-120`, nur `POST /api/k4/governance/check` (`src/index.ts:3569-3591`) | PARTIAL: kein autonomer Pfad ruft `assertAutonomousAction`; Aufrufer setzt `requireApproval:false`/`budgetCap`; Budget count-then-write (TOCTOU). Mit echtem STOP deny-by-default. |
| Budget | Gateway `ai_request` (`gateway.ts:20-75`, Advisory-Lock); zweites `ollama_request` (`src/index.ts:4193-4213`); K4-, Recovery-Cap | PARTIAL/DUPLICATED: zwei unabhängige Tagesbudgets → kombinierte Obergrenze nicht garantiert. |
| Output-Validierung | Zod in `src/ai/agents.ts`, `generateStructured`; `required`-Modus fail-closed | IMPLEMENTED. |
| Prompt-Injection | `OUTPUT_RULES`: Goal = untrusted data, keine Fabrication, keine Prüfungsbehauptung | PARTIAL: Prompt-Regel, keine harte Policy-Engine; kein Input-Detector. |
| Fallback-Transparenz | `_meta.source`/`fallbackReason` | IMPLEMENTED; deterministische Pläne tragen `planned_only`, `passed:null`. |
| Approval | `markWaitingForApproval`, `/api/approvals/*`, Publishing-Checksum/Target/Account | PARTIAL: nur Publishing-Task per Default verpflichtend; `/api/approvals/:id/decide` nur Membership (`:1138-1145`); kein Four-Eyes; UI ohne Freigabetaste. |
| Sandbox Coding-Agent | `src/sandbox-policy.ts`, `src/coding-agent.ts`: Worktree, Whitelist, Patch-Review | PARTIAL: kein OS-Namespace/seccomp; `PHASE_I_SANDBOX_ENABLED` default aus; Patches nie auto-applied. |
| MCP-Fences | `mcp-agent-policy.ts`, `mcp-*-sandbox/resource/cgroup/network`, ein read-only Connector | IMPLEMENTED lokal / EXT live; `mcp-cgroup-limits.ts:28-38` gibt volle Env in argv → Prozesslist-Leak. |
| Workspace-Isolation | `withWorkspaceTransaction` (`lib/db.ts:17-31`), 61 RLS-Tabellen | IMPLEMENTED; 4 dokumentierte Control-Plane-Ausnahmen. |
| Audit | `lib/audit.ts:14-26` mit Redaction | PARTIAL: keine Hash-Kette/Tamper-Evidence; `engine.ts:220-231` ignoriert Audit-Fehler. |
| Memory-/Skill-Gates (L) | RLS, Audit, Hash, 6 statische Checks | PARTIAL: `departmentKey` aus Query; Activation Guard global mutierbar. |

## 5. Phase-L-Fähigkeiten — was wirklich wirkt

| Fähigkeit | Klasse | Beleg | Konsequenz |
|---|---|---|---|
| Skill CRUD + Versionen + Dependencies | IMPL (Metadata) | `src/skill-registry.ts`, `skill-versioning.ts`, `schema.prisma:1187-1230`, 5+4 Tests | Kein Code liest `SkillVersion.status='ACTIVE'` außerhalb der Skill-Module. |
| Skill-Evaluation/Aktivierungsgate | PARTIAL | `src/skill-evaluation.ts:27-172`, 6 Checks | Prüft Hash, Größe, **Feldnamen** (`no_external_effects` via Regex), Capability, Dependencies; kein Verhaltenstest; `resetActivationGuard()` kann global entwaffnen. |
| Enterprise Memory | PARTIAL | `src/enterprise-memory.ts:19-229`, `schema.prisma:1249-1275` | Provenance/Retention/RLS real; ACL `departmentKey` aus `req.query`; Purge manuell. |
| Cross-Agent Transfer | PARTIAL | `src/knowledge-transfer.ts:20-174` | Referenziert Memory/Skill-Version, Audit + Revalidierung, aber kein Laufzeitkonsument akzeptierter Transfers. |
| Decision Replay/Simulation | PARTIAL | `src/decision-replay.ts:19-169` | Read-only-Projektion durch `validateCeoSynthesis`, deterministischer Hash ohne Wall-Clock; keine Policy-/KI-/Budget-Simulation; keine Rekonstruktion historischen Codes. |
| UI | IMPL (read-only) | `public/app.js:353-410`, `tests/frontend-controls.test.ts:502-545` | Drei Quellzustände `connected|no data|error`, fester Hinweis `not verified`; keine Schreibsteuerung. |

`PHASE_L_ACCEPTANCE.md` beschreibt korrekt, was implementiert wurde; die
Klassifizierung hier ist strenger, weil „implementiert" an tatsächlicher
Laufzeitwirkung gemessen wird.

## 6. Self-Healing / Self-Improving

- **Self-Healing:** `src/self-healing.ts:638-1085` klassifiziert Audit-Ereignisse,
  erzeugt nur zwei sichere Aktionen, verlangt Quality Gates und Approval.
  `applyHealing()` hat **keinen** HTTP-/Produktionsaufrufer; endpoint ist
  read-only (`src/index.ts:2193-2232`). `src/recovery-engine.ts` plant/führt
  Recovery aus, aber `dispatchRecoveryWindow()` ist test-only und STOP blockt
  Dispatch/Rollback (`recoveryStopped()`).
  Tests: `self-healing.test.ts` 14, `self-healing-api.test.ts` 1,
  `phase-j-recovery-rollback.test.ts` 2.
- **Self-Improving:** `src/self-improving.ts:94-312` erzeugt drei regelbasierte
  Vorschläge, nie auto-applied. `improvement-review.ts` erlaubt Submit/
  Accept/Reject/Patch-Handoff. **Verifizierter Bug:** `improvement-engine.ts:29`
  liest `title`/`summary`, der Produzent liefert `reason` (`self-improving.ts:42`)
  → `continue` → 0 Tasks. Die Tests prüfen nicht `created > 0`.
- Fazit: kein heimlicher Self-Modify-Pfad; aber auch kein funktionierender
  geschlossener Verbesserungszyklus.

## 7. Free-only im Runtime-Pfad

- Positiv: keine Paid-SDKs in `package.json`; `tests/k7-free-only.test.ts:51-66`
  blockt OpenAI/Anthropic/Google-Generative-Endpunkte; harte Tageslimits;
  402 wird ehrlich ausgewiesen; kein stiller Provider-Wechsel.
- Negativ: `src/ai/provider.ts:37,46-56` und `src/ollama.ts:14-24` rufen
  `https://ollama.com/api/chat` mit `OLLAMA_API_KEY` auf;
  `src/api-integration-center/catalog.ts:227-243` sagt explizit
  „Ollama Cloud is a paid service". `scripts/free-models.json` wird von
  Controllern/Katalogen genutzt, **nicht** vom AI-Gateway. Sieben
  `.opencode/agents/*.md` pinnen weiterhin `ollama-cloud/beam`.
- Klasse: **PARTIAL / EXTERNAL_BLOCKED**. Die Aussage „keine kostenpflichtigen
  Provider im Runtime-Pfad" ist so nicht haltbar; korrekt ist: „keine
  kostenpflichtigen Dienste wurden in diesem Audit aufgerufen".

## 8. Nachste Stufe — verbindliche Reihenfolge (kein Parallelbau)

1. **L.0 Dedup/Governance:** STOP in `engine.ts`/`orchestration.ts` verdrahten;
   K4-Gate in autonome Pfade hängen, `requireApproval`/`budgetCap`
   serverseitig erzwingen; Budgets vereinheitlichen; Scheduler-Aliase und
   `src/ollama.ts`-Dublette auflösen. Keine neue Runtime.
2. **L.9 Phase-L-Wirkung:** `ACTIVE`-Version als einzige ausführbare Quelle;
   Evaluation gegen Verhalten statt Feldnamen; Memory-ACL aus
   authentifizierter Identität statt Query; Transfer-Konsument im bestehenden
   Agent-Runtime; `activationGuard` pro Workspace statt global;
   `refreshImprovements()`-Field-Mismatch beheben.
3. **M/N/O-Bugs:** Approve/Reject-UI und Operator-Gate; Clipping-Verträge;
   Quality-Gate-Containment; `revenueFeedback`-Attribution.
4. **Security:** OS-Sandbox nur wo hardwaremöglich (sonst `HARDWARE_BLOCKED`),
   Audit-Hashkette, Env nicht in argv, Four-Eyes für externe Effekte,
   Browser-Sessions persistent und mit Crash-Recovery.
5. **Abnahme:** negative Cross-Workspace-/Bad-Version-/STOP-/Budget-/Injection-
   Tests; 2× `qa:full`, Playwright/MECE/Frontend unverändert; Replay erzeugt
   0 externe Effekte.

Details und Arbeitspakete: `MASTER_ROADMAP_POST_K.md` und
`POST_K_INVENTORY_AUDIT.md` §3.

## 9. Post-L-Reparaturpaket (2026-12-03, uncommitted) — Wirkung auf §1/§8

Status: **POST_L_REMEDIATION_LOCAL_ACCEPTANCE_COMPLETE**; Branch
`feature/phase-l`, HEAD `1b50efa…`, `origin/main` = `68de13a…`; 35 modified +
3 untracked, absichtlich uncommitted (kein Commit/Push/PR). STOP aktiv.
Verifikation: `tsc`/`eslint`/Build je 0, **519/519 Tests in 129 Dateien**,
**2× qa:full PASSED** (`qa-full-2026-12-03T01-03-56-833Z-11053`,
`qa-full-2026-12-03T02-13-49-532Z-20226`).

| §1-Klasse (alt) | Änderung | Nachweis |
|---|---|---|
| STOP kein globaler Runtime-Stopp → **behoben** | STOP-Gate jetzt in `discovery.ts` (Reservierung + externer Call), `media-download.ts` (409 vor DNS), `publishing.ts` (Check neben Kill-Switch), `jobs.ts::claimJobById` (Gate + zweiter Check vor Lease-Write), `phase-g-pipeline.ts` (Preflight → `skipped/STOP_ACTIVE`), `recovery-engine.ts` (`recoveryStopped()` ohne Fenster), `account-refresh-scheduler.ts` (`refreshStopped()` → `stopGateActive()`), Media-Prozess in `index.ts`. Engine/Orchestration prüfen `stopGateActive()` bereits auf HEAD. | `tests/stop-gate.test.ts` (7/7, u. a. Phase-G-Skip, `RECOVERY_STOPPED`, `refreshStopped()`), `tests/media-jobs.test.ts` (STOP mid-run → `cancelled`) |
| K4-Gate aufrufersteuerbar/TOCTOU → **behoben** | Kill-Switch-Recheck **vor** dem Reservierungs-Write; fremde Approvals (anderes Workspace) werden abgelehnt; Cap-Race bei `K4_DAILY_ACTION_CAP=1` → genau 1 erlaubt, 1 `BUDGET_EXCEEDED`, 1 Audit-Row. | `tests/k4-governance.test.ts` (+2) |
| Free-only nicht im Runtime-Pfad / zwei Budgets → **behoben** | `isFreeModel`-Check der Gateway-Antwort; `/api/ollama/chat` über `reserveRequest`/`recordRequestUsage(…, extra)` statt eigenem Zähler — beide KI-Pfade teilen ein Tagesbudget (`ai_request`); `agent-runtime` übergibt nur `input.provider`. | `tests` der AI-Gateway-/Ollama-Pfade grün in qa:full; K4-Budget-Tests |
| Budgets/Scheduler-Aliase/`src/ollama.ts`-Dublette (§8.1) | **teilweise offen:** Budgets vereinheitlicht; Scheduler-Aliase und `src/ollama.ts`-Dublette nicht in diesem Paket angefasst. | — |
| `refreshImprovements()`-Field-Mismatch (§8.2) | **auf Branch-HEAD beantwortet** (L9-Commit `1b50efa`); neue Regression sichert Persistenz + Idempotenz (3× `approval_rejected` → `created≥1`, zweiter Lauf `created=0`). | `tests/phase-i.test.ts` (+1) |
| Quality-Gate-Containment (§8.3) → **behoben** | `evaluateClip` nutzt `assertWorkspaceMediaPath`; `realpath`-Prüfung gilt für Basename **und** absolute Pfade (Symlink-Flucht → 400); Report speichert nur den Basenamen. | `tests/quality-route.test.ts` (5/5), `tests/quality-gate.test.ts` |
| `revenueFeedback`-Attribution (§8.3) → **behoben** | `clickId`-Attribution, `unattributed`-Bucket, Provision nur aus `approved`/`paid`. | `tests/k3-opportunity.test.ts` (+1: 530 Cent) |
| Operator-Gate/Approvals (§8.3) → **serverseitig behoben** | `requireOperatorRole` auf Memory POST/supersede/purge, Approvals decide, Orchestration-Approve, Browser-Control-Approve → MEMBER 403 `INSUFFICIENT_ROLE`. Frontend-Approve/Reject-UI bleibt offen. | `tests/member-role-403.test.ts` (6/6) |
| Memory-ACL aus Query (§8.2) → **behoben** | `supersedeMemory` nutzt rollenbasierte Sichtbarkeit wie die Read-Pfade (Scope-Negativfall → `null`). | `tests/enterprise-memory.test.ts` (+1) |
| B1 FE/BE-Verträge → **behoben** | `public/app.js` an echte Upload-/Job-/Result-Verträge angepasst; statischer Vertragstest deckt 102 FE-Calls gegen 269 BE-Routen. | `tests/fe-be-contract.test.ts` (4/4), `tests/frontend-controls.test.ts` |
| §8.4 Security-Reste | **offen** (Audit-Hashkette, Env-in-argv, Four-Eyes, Browser-Crash-Recovery u. a.) — nicht Teil des Pakets. | — |
| §8.5 Abnahme | **erfüllt:** negative STOP-/Budget-/Cross-Workspace-/Symlink-/Rollen-Tests, 2× `qa:full` grün; Playwright/MECE/Frontend-Suiten unverändert in der Gesamtzahl enthalten. | siehe Run-IDs oben |

Offen bleiben aus §1/§8 unverändert: Browser-`/download`-No-op und
in-memory-Sessions, UI-Ehrlichkeits-Remainders, Konsolidierungsschuld
(Scheduler-Aliase, `src/ollama.ts`-Dublette, zweite Queue-/Registry-Pfade),
externe Live-Nachweise, Branch-Schutz/PR #80. Nächster Schritt: Phase-L-
GitHub-Integration nach expliziter Freigabe (`GITHUB_INTEGRATION_PLAN_POST_K.md` §11).
