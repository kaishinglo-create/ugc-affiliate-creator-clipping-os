# Phase L — vollständige Bestandsaufnahme und Deduplizierung

Datum: 2026-11-30T23:21:33Z · Branch `feature/phase-l` · Basis
`20866bc02aff3fe94847d7472bfd106a65033e08` (`main`/`origin/main`)

Diese Inventur ist **Read-only** gegenüber dem Phase-K-Stand. Phase K wird
nicht verändert. Quellen: `MASTER_ROADMAP_POST_K.md` (primärer Scope),
`MASTER_ROADMAP.md/.json`, `PROGRESS.json`, `STATE.md`, die fünf Post-K-
Audits, `GITHUB_INTEGRATION_PLAN_POST_K.md`, Architektur-/Security-/Runbook-
Dokumente sowie direkter Code-/Schema-/Testbefund. Bei Widersprüchen haben
Code, Tests, Migrationen und nachweisbare Runtime Vorrang.

## 1. Scope von Phase L (aus der Roadmap, nicht neu erfunden)

Ziel: wiederverwendbare, versionierte Fähigkeiten und kontrolliertes
Unternehmenswissen; Entscheidungen reproduzierbar und übertragbar machen.

Enthalten: L.0 Inventar/Dedup; L.1 zentrale Skill-Registry; L.2
Versionierung/Dependencies; L.3 automatisierte Skill-Tests/Evaluation; L.4
langfristiges Enterprise Memory mit Provenance/Retention/Zugriffskontrolle;
L.5 agentenübergreifender Wissenstransfer; L.6 Agent Replay und isolierte
Entscheidungssimulation; L.7 UI; L.8 Abnahme.

Nicht enthalten (spätere Phasen, nicht vorgezogen): Channel-Strategie/
Community/Sponsoring (M), Avatare/Dubbing/Medienbibliothek (N), P&L/
Forecast (O), GPU-/Hardwarediagnose (P), Mobile/PWA (Q), KDP (R),
Cross-Business-Optimierung (S), finale Produktionsabnahme (T).

## 2. Inventarmatrix

Status: IMPL = IMPLEMENTED, PART = PARTIAL, MISS = MISSING, DUP = DUPLICATE,
EXT = BLOCKED_EXTERNAL, HW = HARDWARE_BLOCKED, NV = NOT_VERIFIED.

| Bereich / Funktion | Status | Vorhandene Implementierung (Beleg) | Lücke | Aktion |
|---|---|---|---|---|
| L.0 Inventar/Dedup | IMPL (dieses Dokument) | Post-K-Audits, `MASTER_ROADMAP_POST_K.md`, Baseline `docs/testing/evidence/phase-l/baseline.json` | keine | als erledigt markieren |
| L.1 Skill-Registry | MISS | `AgentDefinition.capabilities` (`prisma/schema.prisma:716`), `DEPARTMENT_ALLOWED_TOOLS/ACTIONS` (`src/orchestration.ts:59-115`) sind statische Rollenlisten, keine Registry | keine eindeutige Skill-ID, kein Definition-Payload, kein Operator-CRUD, keine Auditierung | neue Workspace-Tabelle `Skill` + Service + Routes; Rollenlisten bleiben unverändert |
| L.2 Skill-Versionierung/Dependencies | MISS | `ImprovementTask.reviewJson`/Digest (`src/self-improving.ts`, `src/improvement-review.ts`) ist Patch-Review, keine Skill-Version | keine Versionen, keine Dependency-Graph-Prüfung, keine Aktivierungssperre | `SkillVersion` + Validierung (Zyklen, fehlende/grenzüberschreitende Deps), Hash |
| L.3 Skill-Tests/Evaluation | MISS | `REQUIRED_QUALITY_GATES = typecheck/lint/tests` in `src/self-healing.ts:95` gilt für Healings, nicht für Skills | keine Skill-Evaluationsergebnisse, kein Gate vor Aktivierung | `SkillEvaluation` + deterministische lokale Prüfungen, Aktivierung nur bei `passed` |
| L.4 Enterprise Memory | MISS | `Insight`, `OperationalPolicy`, `ResearchReport`, `DelegationRecord`, `AuditEvent` (Prisma) speichern Fakten/Entscheidungen, aber kein allgemeines Memory | keine Provenance-/Retention-/Sensitivity-/ACL-Felder, keine Memory-Abfrage mit Audit | `EnterpriseMemory` + Service (`record/query/purge`) + RLS/Negativtests |
| L.5 Wissenstransfer | PART | `OperationalPolicy`/`Insight` sind workspace-weit lesbar; `src/company-agents.ts` schreibt CEO-Synthesis als `Insight` | kein explizites Publish/Subscribe oder Versionsbezug zwischen Agenten | in L.4 aufbauen; keine neue Pipeline |
| L.6 Replay/Simulation | PART | `src/orchestration.ts:282` Idempotency-Replay-Audit; `src/self-improving.ts:58` deterministische Uhr für Tests | kein Entscheidungsreplay, keine isolierte Simulation, keine externen-Effekte-Garantie | später L.6: nur aus `SkillVersion`+`EnterpriseMemory` lesen, keine Provider-/Publishing-/Zahlungs-Calls |
| L.7 UI | MISS | `public/app.js::views` mit 15 Views, keine Skill-/Memory-Ansicht | keine truth-first Anzeige für Skills/Versionen/Evaluation/Memory | später L.7: Status `not verified`, `blocked`, `no data`, `error` explizit |
| L.8 Abnahme | MISS | Phase-K-Gates vorhanden und dokumentiert | keine Phase-L-Abnahme | am Ende L.8 mit eigenen Tests und 2× `qa:full` |
| Agent Runtime | IMPL | `src/ai/agent-runtime.ts::runAgentTask`, `src/ai/gateway.ts`, `src/ai/agents.ts` (Zod) | keine | erweitern, nicht duplizieren |
| CEO/COO/Departments | IMPL | `src/orchestration.ts::DEPARTMENT_KEYS/ensureDepartments/ensureCompanyAgents`, `src/company-agents.ts` | keine | Skills an bestehende Rollen binden, keine neue Hierarchie |
| Queue/Scheduler/Worker | IMPL | `src/jobs.ts`, `src/engine.ts::runEngineTick`, `src/orchestration-lease.ts` | keine | keine zweite Queue; neue Evaluation ist synchron/deterministisch |
| Audit | IMPL | `lib/audit.ts::writeAuditEvent`, `AuditEvent`, RLS-Ausnahme dokumentiert | keine | alle neuen Aktionen über denselben Writer |
| Workspace-Isolation/RLS | IMPL | `lib/db.ts::withWorkspaceTransaction`, 55 Workspace-Tabellen, RLS-Migrationen | neue Tabellen müssen RLS erhalten | Migration mit ENABLE/FORCE RLS + Policy |
| Governance-Gates | IMPL | `src/k4-governance.ts::assertAutonomousAction`, `lib/security.ts::isKillSwitchActive`, STOP | keine | neue Services respektieren Kill-Switch/STOP nachweislich |
| Approval | IMPL | `Approval`-Modell, `/api/approvals/:id/decide`, Publishing-Approval | keine | L.1–L.4 haben keine externen Seiteneffekte; keine neue Approval-Engine |
| Credentials/Secrets | IMPL | `ApiCredential`, `PublishingAccountCredential`, `api-integration-center/crypto.ts` | keine | keine neue Credential-Verwaltung, keine Secrets in Logs |
| Browser/MECE | IMPL | `src/browser-gateway.ts`, `browser-runtime-host`, `.mece-control` | keine | L.7 nutzt bestehende SPA, kein zweiter Browserdienst |
| MCP/API Anything | IMPL (lokal) / EXT | `src/mcp-registry.ts` (1 Connector), `mcp-client.ts` | kein Live-Server | nicht verändern, keine parallele MCP-Architektur |
| Research/Analytics | IMPL/PART | `src/research-scoring.ts`, `src/k3-opportunity.ts`, `src/analytics-sources.ts` | echte Live-Daten fehlen | von L.4 nur lesend/provenanzbasiert nutzen |
| Media | IMPL (lokal) | `src/video/*`, `src/media-*.ts`, `src/phase-g-pipeline.ts` | keine | keine zweite Medienpipeline |
| Finance | PART | `src/affiliate.ts`, `AnalyticsSnapshot` | kein Ledger/P&L (Phase O) | nicht vorziehen |
| Business-Trennung | IMPL (Architektur) | gemeinsame Plattform, getrennte Fachmodule für Affiliate/Clipping/Creator; KDP fehlt komplett | KDP `MISSING` (Phase R) | Skill-/Memory-Modelle sind fachneutral, keine Business-Logik vermischen |

## 3. Deduplizierung — was ausdrücklich NICHT neu gebaut wird

1. Keine zweite Agent-Runtime: `runAgentTask` bleibt einziger Einstieg.
2. Kein zweiter Scheduler: nur `engineTickHandler`/`runEngineTick`.
3. Keine zweite Queue: `Job` bleibt einzige durable Queue; Skill-Evaluation
   ist synchron und erzeugt keine Jobs.
4. Keine zweite Credential-Verwaltung: bestehender AES-GCM-Writer bleibt.
5. Keine zweite Browser-Runtime: L.7 erweitert `public/app.js`.
6. Keine parallele MCP-Architektur: kein neuer Connector.
7. Keine zweite Audit-Pipeline: `writeAuditEvent` für alle neuen Aktionen.
8. Keine zweite Approval-Engine: L.1–L.4 haben keine externen Effekte.
9. Keine zweite Workspace-Isolation: `withWorkspaceTransaction` + RLS.
10. Keine redundanten Analytics: Enterprise Memory speichert Provenanz, keine
    zweiten Metriken.
11. `AgentDefinition.capabilities` bleibt Rollen-/Tool-Beschreibung; die neue
    Skill-Registry ergänzt sie, ersetzt sie nicht.
12. `OperationalPolicy`/`Insight` bleiben Entscheidungs-/Policy-Rows; Enterprise
    Memory ergänzt sie um Provenance/Retention/ACL, dupliziert ihre Inhalte
    nicht automatisch.

## 4. Architektur, die Phase L erweitert

- Prisma/PostgreSQL + RLS (`lib/db.ts`), 60 Modelle vor Phase L, 51 Migrationen.
- Fastify-API in `src/index.ts` (246 registrierte Routen inkl. statischer).
- Agentenhierarchie `orchestration.ts` + `company-agents.ts`.
- Audit `lib/audit.ts`, Governance `src/k4-governance.ts`, STOP-Datei.
- AI Gateway `src/ai/gateway.ts` mit genau einem freien Provider und
  Tagesbudget.
- SPA `public/app.js` (15 Views) für spätere L.7-Anzeige.

## 5. Widersprüche / Einschränkungen

- Kein inhaltlicher Widerspruch zwischen Roadmap und Code: beide weisen
  Skill-Registry, Versionierung, Evaluation, Enterprise Memory, Replay und
  UI als fehlend aus. Die Roadmap nennt L.0 „Inventar/Dedup"; dies ist mit
  diesem Dokument erledigt.
- Roadmap verlangt „keine externe Freigabe nötig" für L; das gilt nur für
  L.1–L.4. Externe Live-Verifikation anderer Bereiche bleibt trotzdem
  `EXTERNAL_BLOCKED`, `NOT_MEASURED` oder `HARDWARE_BLOCKED`.
- `AgentDefinition.capabilities` ist ein `Json`-Feld ohne Versionierung; es
  darf nicht als Skill-Registry uminterpretiert werden (sonst DUPLICATE).
- `ImprovementTask` hat Review-/Digest-Felder, aber keine Skill-Versionen;
  keine Wiederverwendung als Versionsspeicher ohne explizite Migration.

## 6. Blocking-Klassifikation (strikt getrennt)

- `CODE_BLOCKED`: keine für L.1–L.4.
- `EXTERNAL_BLOCKED`: keine für L.1–L.4; alle Plattform-/KDP-/API-Anything-
  Themen gehören späteren Phasen und bleiben blockiert.
- `HARDWARE_BLOCKED`: keine für L.1–L.4.
- `NOT_VERIFIED`: Free-only-Quoten, externe Live-Verifikation, 24/7,
  Betriebs-RPO/RTO — unverändert aus Phase K.
- `APPROVAL_PENDING`: Push/PR/Merge für Phase L; Produktivfreigabe; keine
 Produktionsfreigabe.

**Ergebnis:** Phase L kann ohne ungelösten kritischen Architektur-, Sicher-
heits- oder Scope-Konflikt mit L.1 beginnen. Der konkrete atomare Plan steht
in `PHASE_L_IMPLEMENTATION_PLAN.md`.
