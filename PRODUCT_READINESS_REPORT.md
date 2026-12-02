# Product Readiness Report — UGC OS nach Phase K / Phase L

Datum: 2026-12-02 · Read-only-Bewertung · Branch `feature/phase-l`,
HEAD `d89b853…` · Keine Produktivfreigabe.

## 1. Urteil

**Gesamturteil: NICHT PRODUKTIONSREIF — `POST_K_PRODUCT_READINESS_NOT_MET`.**

Das Repository ist ein umfangreiches, lokal gut getestetes System mit einem
stabilen technischen Kern. Es ist **kein** fertiges, autonom wirtschaftlich
nutzbares Produkt. Phase L hat das Wissens-/Fähigkeitssystem als
Speicher- und Audit-Schicht ergänzt; es hat die Autonomie noch nicht
verändert, weil keine Runtime diese Artefakte konsumiert. Vier im Code
verifizierte Bugs, mehrere Sicherheitslücken und sämtliche externen
Live-Nachweise bleiben offen. Autonomie endet bei deterministischen
Planern und human-approved Einzelschritten; ein positiver wirtschaftlicher
Ertrag ist nicht belegbar.

| Dimension | Bewertung | Begründung |
|---|---|---|
| Technische Implementierung | **stark / lokal** (8/10) | 271 Routen, 66 Prisma-Modelle, 56 Migrationen + Lock, 474/474 Tests, 2× `qa:full` grün, Queue/Leases/Recovery, echte Medienartefakte, sechs neue RLS-Tabellen in Phase L. Kein CI für `feature/phase-l`. |
| Tatsächliche Funktionsfähigkeit | **mittel / lokal** (5/10) | Lokale Abläufe laufen; Clipping-Studio ist gegen die echte API **nicht** verdrahtet; Live-OAuth/Publishing/Analytics/MCP/KDP nicht verifiziert; harte `AUTHORIZED` und leere Highlights. |
| Autonomie | **begrenzt** (4/10) | CEO/COO/Departments sind persistiert, aber code-fester DAG; Skills/Memory/Replay storage-first ohne Konsument; STOP ist kein globaler Stopp; kein Closed-Loop-Self-Improving. |
| Wirtschaftliche Nutzbarkeit | **nicht belegt** (2/10) | Keine echten Konten/Provisionen/Royalties/Quoten; kein P&L; `revenueFeedback` ordnet alles falsch zu; kein 30-Tage-Betrieb. |
| Betriebsreife | **unvollständig** (5/10) | RUNBOOK/Backups/Restore-Drill; RPO/RTO `NOT_MEASURED`, kein 24/7-Nachweis, Browser-Sessions nicht persistent, keine echte Alert-Zustellung. |
| Governance/Sicherheit | **solide mit Residualrisiken** (6/10) | RLS, AES-GCM, Kill-Switch, STOP, Approval, Audit; aber STOP nicht global, K4-Check vom Aufrufer manipulierbar, Member darf freigeben, Quality-Pfad offen, kein Branch-Schutz, keine OS-Sandbox. |

Die Zahlen sind **bewertende Einschätzungen**, keine gemessenen Produktscores
und dürfen nicht als Abnahmequote zitiert werden.

## 2. Was tatsächlich funktioniert (mit Beleg)

1. **Queue und Wiederherstellung:** `src/jobs.ts` mit Leases, Heartbeats,
   Fencing, DLQ, Requeue. 30-min-Soak: 6.863 eindeutige Jobs (6.713
   erfolgreich, 150 Dead Letter), 0 offene Jobs, 843 Crash-Recoveries,
   7.556 Ereignisaufrufe vollständig erklärt (`PHASE_K5_ACCEPTANCE.md` §3.1,
   `soak-id-accounting.json`: 530/530/527/0, 9/9 Checks).
2. **Lokale Medienproduktion:** FFmpeg-/Whisper-Pipeline mit echtem
   1080×1920-Artefakt, SRT/VTT, Thumbnails, drei Aspect-Profile;
   `verify:media` PASS. Automatisierte Suite nutzt Test-Doubles, reale
   Läufe sind dokumentierte Manual-Gates.
3. **Workspace-Isolation:** 61 Tabellen RLS-Audit mit nicht-privilegierter
   Rolle, negative Cross-Workspace-Tests in allen sechs Phase-L-Suiten,
   Owner-only Erasure.
4. **Phase-L-Wissensschicht:** versionierte Skills mit Hash/Dependency-
   Prüfung, 6 statische Evaluation-Checks, Enterprise Memory mit Provenance,
   Transfer- und Replay-Rows, truth-first UI im bestehenden Agenten-Tab
   (kein 16. Tab); 28 neue Tests, 474/474 gesamt.
5. **Lokale Agenten-/Hierarchie-Logik:** echte `Department`-/,
   `AgentDefinition`-, `DelegationRecord`-, `OperationalPolicy`-Rows;
   Zod-validierte Ausgaben, gelabelte deterministische Fallbacks.
6. **Publishing-/Affiliate-Logik lokal:** Approval mit Checksum/Target/
   Account-Bindung, keine Fake-Uploads; Affiliate-Ledger mit HMAC-Prüfung,
   Provisionen nur aus echten importierten Zeilen, `null` bleibt `—`.
7. **Ehrlichkeit bei fehlenden Daten:** `NO_ROWS`/`NOT_CONFIGURED` statt
   erfundener Werte in `analytics-sources.ts`; `liveVerified:false`,
   `connectivity:'UNVERIFIED'`, `EXTERNAL_LIVE_VERIFIED: NONE`.
8. **Dokumentation und Gates:** K.1–K.8- und L-Reports, RUNBOOK,
   Threat Model, Security Evidence, 2× `qa:full` je Phase.

## 3. Was nicht funktioniert oder fehlt

| Mangel | Klasse | Beleg / Wirkung |
|---|---|---|
| Clipping-Studio gegen echte API funktionslos | CODE_BLOCKED (verifiziert) | `public/app.js:811,822,798-805` vs `src/index.ts:3093-3110,2830-2831`, `media-workspace.ts:88-109`; Tests mocken falsche Verträge. |
| `/api/quality/evaluate` akzeptiert beliebigen Pfad | CODE_BLOCKED (verifiziert) | `src/index.ts:3233-3241`, `src/quality-gate.ts:46`; kein Containment, kein Test. |
| `revenueFeedback()` ordnet alles `unattributed` zu | CODE_BLOCKED (verifiziert) | `src/k3-opportunity.ts:126` ohne `id`, `:132` vergleicht `row.id`. |
| `refreshImprovements()` erzeugt 0 Tasks | CODE_BLOCKED (verifiziert) | `improvement-engine.ts:29` liest `title`, Produzent liefert `reason`. |
| STOP ist kein globaler Runtime-Stopp | PARTIAL | `engine.ts`/`orchestration.ts` prüfen nur DB-Kill-Switch; `recoveryStopped()` nur in Recovery/K4. |
| Free-only im Runtime-Pfad nicht erfüllt | PARTIAL / EXT | `src/ai/provider.ts:37` nutzt Paid-Endpoint `ollama.com/api/chat`; Free-Allowlist nicht im Gateway; 7 Agenten pinnen `ollama-cloud/beam`. |
| Skills/Memory/Replay ohne Laufzeitwirkung | PARTIAL | Kein Konsument von `ACTIVE`, Memory oder akzeptierten Transfers; Evaluation prüft Feldnamen. |
| Memory-ACL aus Query-Input | PARTIAL | `src/index.ts:1485-1487,1515-1517`. |
| K4-Gate manipulierbar | PARTIAL | `src/index.ts:3586-3587`: `requireApproval:false`, freies `budgetCap`; TOCTOU. |
| Member darf Freigaben entscheiden | PARTIAL | `/api/approvals/:id/decide` ohne Operator-Rolle (`index.ts:1138-1145`); UI nur Revoke. |
| Keine echten OAuth-/Plattformzugänge | EXTERNAL_BLOCKED | Publishing, Analytics, Creator Data, Multi-Account nicht live nutzbar. |
| Amazon-KDP, AutoClip, Firecrawl, Awesome-Selfhosted | MISSING | Docs-only; null Treffer in `src/lib/prisma/public/tests`; PR #80 offen. |
| Kein Ledger/P&L/Forecast | MISSING | Keine Wirtschaftlichkeitssteuerung; Biom/monetäre Aussagen nicht belegbar. |
| UI-Ehrlichkeit teilweise | PARTIAL | Harte `AUTHORIZED`, `highlights: []`, Fallback-Nullen statt `—`, absoluter Connectivity-Claim. |
| RPO/RTO, 24/7, Hardware | NOT_MEASURED / HW | Kein Betriebsnachweis, kein Power-Loss/Wake-on-LAN/Thermik, keine OS-Sandbox. |
| CI für `feature/phase-l`, Branch-Schutz | NOT_VERIFIED / APPROVAL_PENDING | Kein PR/Lauf; `main` nicht geschützt; PR #80 konfliktierend. |

## 4. Autonomie — nüchtern betrachtet

- Die Hierarchie CEO → COO → Departments ist real persistiert, aber jedes
  Orchestrierung beginnt mit einem Owner-`goal`. Der 12-Task-DAG ist
  fix codiert (`src/orchestration.ts:304-345`); CEO-Synthese ist ein
  Success-Validator (`src/company-agents.ts:47-76`). Keine eigene
  Zielgenerierung, keine Portfolio-/Budgetverteilung.
- `AGENT_AI_MODE=auto` liefert bei fehlendem Provider einen **gelabelten**
  deterministischen Plan. Das ist ehrlich, aber keine KI-Autonomie.
- Phase L ergänzt Registry/Version/Evaluation/Memory/Transfer/Replay —
  alles korrekt mit RLS und Audit, aber ohne Laufzeitkonsument. Die
  Autonomie erhöht sich dadurch **nicht** messbar; sie erhöht sich erst
  mit L.9 der Roadmap.
- Self-Healing darf nur zwei sichere Aktionen vorschlagen; `applyHealing`
  hat keinen Produktionsaufrufer. Self-Improving erzeugt Vorschläge und
  Patches, die ein Mensch prüfen muss; `refreshImprovements()` erzeugt
  derzeit gar keine Tasks.
- Der Coding-Agent ist Worktree + Policy, laut `src/sandbox-policy.ts:35-43`
  ohne wirksame OS-Isolation. Der STOP-File gilt nicht für Engine und
  Orchestration.
- Publishing und Zahlungs-/Steuerdaten bleiben zwingend human-approved;
  „0 manuelle Eingriffe" ist Roadmap-Ziel (R/S), nicht erreicht und
  rechtlich/plattformseitig nicht garantierbar.

## 5. Wirtschaftliche Nutzbarkeit

- **Affiliate:** lokales Ledger mit echten Importen möglich; ohne Netzwerk-
  API keine automatische Conversion-Erfassung, kein Payout; Webhook-Secret
  fehlt. `revenueFeedback()` liefert falsche Zuordnung.
- **Clipping:** technisch produzierbar; das eigentliche Studio ist gegen
  die Backend-Verträge nicht funktionsfähig; ohne autorisierte Quellen
  und echte Konten kein veröffentlichbarer Output.
- **Creator Revenue:** Performance-Metriken sind keine Einnahmen; ohne
  Plattform-Tokens bleibt alles `NOT_CONFIGURED`; kein eigenes Dashboard.
- **KDP:** nicht vorhanden; Royalties nicht abrechenbar.
- **Kosten:** Ollama-Cloud-Quoten `NOT_MEASURED`; der Runtime-Pfad nutzt
  einen kostenpflichtigen Dienst, dessen Free-Allowlist ihn nicht steuert.
- **Fazit:** **kein Nachweis eines positiven oder auch nur messbaren
  Geschäftsergebnisses.** Das System bildet Prozesse ab, belegt aber nicht,
  dass sie Ertrag bringen.

## 6. Risiko- und Entscheidungsmatrix

| Risiko | Eintritt / Wirkung | Empfehlung |
|---|---|---|
| Live-Freigabe ohne echte Konten/ToS-Prüfung | Hoch / Sperre, Rechtsrisiko | Vorher OAuth-Freigaben und R.0; nie CAPTCHA/MFA umgehen. |
| Clipping-UI sendet falsche Verträge | Hoch / User glaubt an funktionierende Pipeline | N.8 vor jeder UI-Erweiterung; Tests auf echte Verträge umstellen. |
| `rightsStatus:"AUTHORIZED"` als Default | Mittel / Rechteverletzung | Backend gegen Quelle prüfen; UI-Härtung N.10. |
| Fehler als leere Daten / Null interpretiert | Mittel / falsche Entscheidungen | Pro Datenquelle Fehlerzustand (L.7/M.6); `—` statt 0. |
| STOP keine globale Bremse | Hoch bei Freigabe | L.0: STOP in Engine/Orchestration/K4 verdrahten. |
| Member darf freigeben / kein Branch-Schutz | Mittel / unbemerkter Merge | Q + L.10: Operator-Gate, Branch-Schutz, Four-Eyes. |
| Paid-Fallback „aus Versehen" | Mittel / Kosten | L.0: ein Budget, Free-Allowlist im Gateway, Paid-Scan je Phase. |
| Kein RPO/RTO | Hoch bei Ausfall | T.5: echte Backup-Kadenz, Off-Host, Restore-Messung. |
| Doppelte Scheduler/Controller/Resolver | Mittel / doppelte Jobs | §0 der Roadmap; L.0/Q.5. |

## 7. Bedingungen für Produktreife

Die Bewertung darf nur dann nach oben korrigiert werden, wenn **alle**
folgenden Nachweise vorliegen:

1. L.0/L.9 und M–S implementiert und lokal abgenommen, mit den in
   `MASTER_ROADMAP_POST_K.md` definierten Abnahmekriterien; die vier
   verifizierten Bugs geschlossen.
2. Echte, autorisierte Live-Verifikation für OAuth, Publishing, Refresh/
   Revoke, Analytics, MCP und — falls rechtlich/technisch zulässig — KDP;
   `EXTERNAL_LIVE_VERIFIED` statt `EXTERNAL_BLOCKED`.
3. Gemessenes Betriebs-RPO/RTO, 7-Tage- und 30-Tage-Controlled-Soak mit
   autorisierten Daten, 0 Datenverluste.
4. Branch-Schutz, Operator-/Four-Eyes-Freigabe, CI für den exakten
   Release-SHA (Phase L currently ohne PR/Lauf).
5. Wirtschaftliche Auswertung mit Ist-Werten, Kosten und Unsicherheit;
   keine geschätzten Beträge als Einnahmen.
6. Freigabe durch den Owner — vorher bleibt STOP aktiv, Controller/
   Supervisor gestoppt, kein Deployment und kein Publishing.

## 8. Abschlussstatus

**PHASE_K_GITHUB_INTEGRATION_COMPLETE · PHASE_L_LOCAL_ACCEPTANCE_COMPLETE ·
PHASE_M_ANALYSIS_COMPLETE · POST_K_PRODUCT_READINESS_NOT_MET.**

Phase K ist über PR #103 mit grüner PR-/Post-Merge-CI in `main` integriert;
GitHub-Integration ist keine Produktionsfreigabe. Phase L ist lokal
abgenommen, aber nicht gepusht; die vollständige GitHub-Vorbereitung liegt
in `GITHUB_INTEGRATION_PLAN_POST_K.md` §11 und wartet auf Freigabe.

Das ist keine Aufforderung zum sofortigen Weiterbau. Es ist die ehrliche
Grundlage für eine Freigabeentscheidung. Die technische Basis ist gut;
das Produkt ist es noch nicht. STOP bleibt aktiv; Controller und Supervisor
bleiben gestoppt; kein Deployment, kein Publishing, keine kostenpflichtigen
Provider.
