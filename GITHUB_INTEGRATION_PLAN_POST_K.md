# GitHub-Integrationsplan Post-K (ausgeführt)

Datum: 2026-11-30 · Abschlussstatus: **GITHUB_INTEGRATED = true**,
**PHASE_K_GITHUB_INTEGRATION_COMPLETE**. Die unten in §1–§7 beschriebenen
Schritte waren der vorbereitende Plan; der tatsächliche Ablauf und die
Ergebnisse stehen in §9–§10. Kein Deployment, Publishing, Produktivbetrieb
oder STOP-Aufhebung.

## 1. Ist-Stand (historischer Ausgangszustand vor C1)

- `HEAD == origin/main == a159c83bf8d772ce391ffeb4bf2185f6807fd859`.
- Arbeitsbaum: 42 uncommittete Pfade (9 modifiziert, 33 untracked; die
  Zunahme gegenüber den ursprünglich genannten 41 ist das neue
  Diagnosetool `docs/testing/tools/k5-id-accounting.ts`).
- `git diff --check` = 0; keine Merge-Konflikte (`diff-filter=U` leer).
- PR #100 `feature/k2-mcp-cgroup-limits` → `main`: OPEN, Draft,
  `MERGEABLE`/`CLEAN`, 3 Dateien, +25/−2, Checks `check` und `monitoring`
  SUCCESS. Inhalt lokal vorhanden und getestet.
- CI `46315169349` für `a159c83` SUCCESS. Für den lokalen Stand gibt es
  keinen CI-Lauf.
- Branch-Schutz für `main`: nicht konfiguriert (API 404).

## 2. Ziel der Integration

Den lokal abgenommenen Stand `1950ec57…` mit nachvollziehbaren,
atomaren Commits in `main` überführen — erst nach ausdrücklicher
Freigabe. Danach CI auf dem exakten Release-SHA und Abschluss von
PR #100 in kontrollierter Reihenfolge. Kein Deployment, kein
Produktivbetrieb, keine STOP-Aufhebung.

## 3. Empfohlene Commit-Reihenfolge (trocken geplant)

| Nr. | Dateigruppen | Inhalt | Gate vor Commit |
|---|---|---|---|
| C1 | `PHASE_K1_ACCEPTANCE.md` … `PHASE_K4_ACCEPTANCE.md`, `PHASE_K1_CLOSEOUT.md` | K.1–K.4 Abnahmeberichte | Keine Codewirkung; `git diff --check`. |
| C2 | `scripts/k1-rls-audit.mjs`, `docs/testing/evidence/phase-i/db-verification.json` | RLS-/DB-Evidenz | Report-Dateien stimmen mit Berichten überein. |
| C3 | `src/k3-ab.ts`, `src/k3-opportunity.ts`, `tests/k3-opportunity.test.ts`, `scripts/verify-k3-video.ts`, `PHASE_K3_ACCEPTANCE.md` | K.3-Code + Test | `tests/k3-opportunity.test.ts`, Typecheck. |
| C4 | `src/k4-governance.ts`, `tests/k4-governance.test.ts`, `PHASE_K4_ACCEPTANCE.md` | Governance-Gate | `tests/k4-governance.test.ts`. |
| C5 | `scripts/k5-soak.ts`, `k5-queue-load.ts`, `k5-load-test.ts`, `k5-restore-drill.mjs`, `PHASE_K5_ACCEPTANCE.md`, `docs/testing/evidence/phase-k/{soak,load-test,restore-drill,progress,source-freeze}*.json` | K.5-Harness + Evidenz + Job-Differenz §3.1 | Keine echten Workspaces betroffen; Reports vorhanden. |
| C6 | `src/workspace-erasure.ts`, `tests/k6-workspace-erasure.test.ts`, `PHASE_K6_ACCEPTANCE.md`, `docs/security/THREAT_MODEL.md` | K.6 Erasure/Threat Model | `tests/k6-workspace-erasure.test.ts`. |
| C7 | `PHASE_K7_ACCEPTANCE.md`, `docs/security/FREE_ONLY_OPERATION.md`, `tests/k7-free-only.test.ts` | K.7 Free-only | `tests/k7-free-only.test.ts`; Paid-Scan 0. |
| C8 | `PHASE_K8_ACCEPTANCE.md`, `docs/operations/RUNBOOK.md`, `docs/security/SECURITY_EVIDENCE.md`, `scripts/source-freeze.mjs`, `security-evidence.mjs`, `docs/testing/evidence/phase-k/{source-freeze-k5-final,secret-scan*,security-evidence,rls-audit,soak-id-accounting}.json`, `docs/testing/tools/k5-id-accounting.ts`, `PHASE_K5_ACCEPTANCE.md` (finale §3.1) | K.8 + Finaldokumentation + Diagnosetool | Freeze-Hash unverändert; ID-Abgleich `passed`. |
| C9 | `src/discovery.ts`, `src/mcp-cgroup-limits.ts`, `src/index.ts`, `src/recovery-engine.ts`, `MASTER_ROADMAP.md/.json`, `PROGRESS.json`, `docs/autonomous-build/STATE.md`, `tests/mcp-cgroup-limits.test.ts` | K.2-/Freeze-Code plus Status | Volle Suite + Browser-Gates; PR-#100-Inhalt identisch. |

Hinweis: `docs/**` ist nicht Teil der Freeze-Roots. Die fünf Post-K-Audit-
Dokumente und dieser Plan können ohne Refreeze ergänzt werden; ein
Refreeze wäre nur bei Codeänderungen nötig.

## 4. PR-#100-Behandlung (was immer vor C9)

1. Bytegenauer Abgleich durchgeführt (`docs/testing/evidence/phase-k/pr100-byte-compare.json`):
   PR-Head `00a1649b…` ist **nicht** bytegleich, aber der lokale Stand ist
   funktional eine Obermenge. `src/discovery.ts` hat lokal zusätzlich die
   Re-Fence-Prüfung unmittelbar vor `callTool` (PR prüft nur einmal vor dem
   Dispatch); `src/mcp-cgroup-limits.ts` ist semantisch gleich (formatiert/
   dokumentiert, gleiche systemd-run-Properties); der lokale Test hat 3 statt
   2 Fälle.
2. Entscheidung: PR #100 **nicht erneut anwenden** — das würde die
   Re-Fence-Härtung zurücknehmen und den Connector doppelt implementieren.
   Nach grünem Integrations-SHA PR als `superseded` schließen oder nur mit
   ausdrücklicher Freigabe mergen. **Kein** stilles `admin merge`.
3. Danach erneut `git diff --check`, volle Suite und CI.
4. Kein Push auf `main` ohne Branch-Schutz; empfohlen: Required Check
   `check` + `monitoring`, 1 Approval, keine Admin-Bypasses.

## 5. Gates nach der Integration

- `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json` PASS.
- `node node_modules/eslint/bin/eslint.js .` PASS.
- Build PASS; `dist/src/generated` wie dokumentiert kopiert.
- Vitest: 446/446 in 117 Dateien, Exit 0.
- Zwei isolierte `qa:full`-Läufe, Watchdog aus, Exit 0.
- Playwright 9/9, MECE 30/30, Frontend 23/23, Medienregression PASS.
- RLS-Audit 55 Tabellen/0 Issues mit `ugc_os_app`; Secret-/Paid-Scan 0.
- CI auf dem **exakten** Push-SHA SUCCESS; Monitoring-Check SUCCESS.
- Danach erst: Status in `STATE.md`/`PROGRESS.json`/`MASTER_ROADMAP.md`
  auf `GITHUB_INTEGRATED` heben. `EXTERNAL_LIVE_VERIFIED` bleibt `none`.

## 6. Governance während der Integration

- `docs/completion/controller/STOP` bleibt aktiv.
- Controller/Supervisor bleiben gestoppt; `ugc`/`control` nicht starten.
- Kein Deployment, kein Publishing, keine kostenpflichtigen Provider.
- Kein Push/Merge ohne explizite Freigabe. Dieser Plan ist die
  Vorbereitung, keine Ermächtigung.

## 7. Status

## 8. Ergebnisse der lokalen Gesamtabnahme (2026-11-30)

Integrationsbranch: `integration/phase-k-c1-c9-2026-11-30`, lokal. Die
Commits C1–C9 (`7736e13` … `6b1cd98`) sind auf `a159c83` aufgebaut. Arbeitsbaum
nach C9 sauber, `git diff --check` = 0, keine Merge-Konflikte.

| Gate | Ergebnis |
|---|---|
| Typecheck | Exit 0 |
| ESLint | Exit 0 |
| Build (inkl. `src/generated`-Kopie) | Exit 0 |
| Vitest vollständig | **446/446 in 117 Dateien**, Exit 0, 847,37 s |
| `qa:full` #1 | `qa-full-2026-11-30T21-41-34-649Z-84476`: **446/446**, Exit 0, Watchdog aus, 812,51 s |
| `qa:full` #2 | `qa-full-2026-11-30T21-55-38-126Z-87526`: **446/446**, Exit 0, Watchdog aus, 870,69 s |
| Playwright (`scripts/e2e.mjs`) | **9/9**, Exit 0 |
| MECE-Browsercheck | **30/30**, Exit 0 |
| Frontend-Tab-Abnahme | **23/23**, Exit 0 |
| Medienregression (`verify-media-runtime.ts`) | PASS, Exit 0 |
| RLS-Audit | **55 Workspace-Tabellen, 0 Issues**, Rolle `ugc_os_app`, `superuser=false`, `bypassrls=false` |
| Security-/Paid-Scan | **574 Dateien, 3 Werte, 0 Findings**, kein getracktes `.env`, keine Paid-Deps/-Endpunkte |
| Freeze | Hash `1950ec57…`, 305 Dateien unverändert |

Hinweis zur Ehrlichkeit: der erste Playwright-Aufruf war aufgrund eines
falsch formulierten Kommandos (doppeltes `node`) fehlgeschlagen; der
korrigierte Aufruf lief vollständig mit 9/9 und Exit 0. Es gab keinen
Testfehler in der Anwendung.

PR #100 wurde bytegenau geprüft: die lokalen Dateien sind nicht bytegleich,
aber funktional eine Obermenge (zusätzliche Re-Fence-Prüfung vor dem
MCP-Tool-Call, semantisch gleicher Cgroup-Wrapper, 3 statt 2 Tests). Der PR
wurde deshalb **nicht erneut angewendet**; Nachweis:
`docs/testing/evidence/phase-k/pr100-byte-compare.json`.

## 9. Endzustand

**Historischer Zwischenstand vor dem Push; durch §10 überholt.**

## 10. Ausgeführte Integration und Verifikation

- Pre-Push-Gate bestanden: Branch `integration/phase-k-c1-c9-2026-11-30`,
  HEAD `82955e69435bb05029c0e8105f5e56b591603c94`, Working Tree sauber,
  `git diff --check` sauber, STOP aktiv, Controller/Supervisor gestoppt,
  `ugc`/`control` gestoppt.
- Push nur dieses Branches; Remote-SHA exakt `82955e6…`. Kein direkter Push
  auf `main`.
- Integrations-PR **#103** (`82955e6… → main`), regulär erstellt, kein Draft,
  kein Admin-Merge. PR-CI auf genau `82955e6…`:
  `check` SUCCESS (Run `46530264283`), `monitoring` SUCCESS (Run
  `46530264235`); keine weiteren verpflichtenden Checks offen.
- Merge: `2026-11-30T22:51:01Z`, Merge-Methode `merge`, Merge-Commit
  `84728dd4d0cb8188539268521eb1dee54d12ed83`. `origin/main` = lokales
  `main` = `84728dd…`. Baum identisch mit dem geprüften PR-Head; nur der
  Merge-Commit ist hinzugekommen.
- Post-Merge-CI Run `46531114625` auf `84728dd…`: SUCCESS, abgeschlossen
  `2026-11-30T22:56:14Z`.
- PR #100 nach verifiziertem main als `superseded` geschlossen
  (`2026-11-30T22:56:58Z`), nicht gemergt. main enthält seinen funktionalen
  Inhalt vollständig und zusätzlich die Re-Fence-Prüfung sowie 3 statt 2
  Cgroup-Tests.

**Endzustand: GITHUB_INTEGRATED = true / PHASE_K_GITHUB_INTEGRATION_COMPLETE.**

- STOP aktiv; Controller und Supervisor gestoppt; `ugc`/`control` gestoppt;
  Browser-Dienst :3200 unverändert.
- Kein Deployment, kein Publishing, kein Produktivbetrieb, keine
  kostenpflichtigen Provider, keine externen Live-Aktionen, kein 24/7-Betrieb.
- Externe Live-Verifikation weiterhin offen; GitHub-Integration ist keine
  Produktionsfreigabe.

## 11. Phase L — vollständige GitHub-Integration vorbereitet, NICHT ausgeführt (2026-12-02)

Dieser Abschnitt ist **Vorbereitung, keine Ermächtigung**. Es wurden kein Push,
kein PR, kein Merge, kein Status-Flip und kein Deployment ausgeführt.

### 11.1 Verifizierter Ist-Stand (read-only)

| Prüfung | Befund |
|---|---|
| Working Tree | sauber, `git status --porcelain` = 0, `git diff --check` = 0 |
| Branch | `feature/phase-l`, HEAD `d89b85329653571f467b974704531e661fa24970` |
| Remote-Branch | `feature/phase-l` existiert **nicht** auf `origin` (`git ls-remote`) |
| Delta zu `main` | 11 Commits, 32 Dateien, +5.244/−4; `main` `20866bc…` ist direkter Vorfahre |
| Merge-Konflikte | **keine möglich** (`git merge-base --is-ancestor main feature/phase-l` = true; Fast-Forward) |
| `main` lokal/remote | identisch `20866bc02aff3fe94847d7472bfd106a65033e08` |
| CI `main` | Run `46533571939` SUCCESS (`check`); Dokumentation nennt keine Run-ID, GitHub verifiziert sie |
| Phase-L-Gates | lokal grün am Freeze-Head `f8f9263…`: 474/474 in 123 Dateien, 2× `qa:full`, Playwright 9/9, MECE 30/30, Frontend 23/23, RLS 61/0, Scan 594/3/0 |
| Freeze | `373ff469…`, 323 Dateien; seit `f8f9263…` **nur Docs-Commits** (`e1ca8a6`, `d89b853`), Code-Diff leer |
| Branch-Schutz `main` | **nicht konfiguriert** (GitHub API 404) |
| Offene PRs | #80 `docs/roadmap-firecrawl-selfhosted` (OPEN, `CONFLICTING`, seit 2026-11-29) — decided before any new PR, nicht übernehmen |
| Geschlossene PRs | #100 CLOSED/Draft/`CONFLICTING` (superseded), #103 + #104 MERGED |
| Governance | STOP aktiv, Controller/Supervisor gestoppt, `ugc`/`control` `pid=none` |

### 11.2 Freigabe-bedürftige Reihenfolge (trocken geplant)

1. **Freigabeentscheidung Owner:** Push, PR, CI, Merge und Status-Flip separat freigeben; keine stillschweigende Fortsetzung von Phase K.
2. **PR #80 klären:** veralteter, konfliktierender Docs-PR — schließen oder bewusst aktualisieren, bevor ein neuer PR entsteht.
3. **Pre-PR-Gate am exakten Integrations-Head:** Freeze-/Code-Diff bestätigen (bereits leer); falls danach Code geändert wird: neuen Freeze und betroffene Gates erneut laufen lassen.
4. **Push ausschließlich `feature/phase-l`** (kein direkter Push auf `main`); Remote-SHA gegen lokalen HEAD prüfen.
5. **PR `feature/phase-l → main`** ohne Draft und ohne Admin-Merge. `ci.yml` hat keinen Trigger für `feature/phase-l`, wohl aber `pull_request → main`; daher CI zwingend am PR-Head abwarten (`check`, `monitoring`, ggf. Restore-Drill).
6. **Branch-Schutz vor dem Merge** aktivieren (requires status checks, kein Admin-Bypass); ohne Schutz bleibt der Merge ein Residualrisiko.
7. **Regulärer Merge**, danach Post-Merge-CI auf dem exakten Merge-SHA; Baum-Vergleich PR-Head vs. Merge.
8. **Status erst danach** in `STATE.md`, `PROGRESS.json`, `MASTER_ROADMAP.md` auf `PHASE_L_GITHUB_INTEGRATED` heben. `EXTERNAL_LIVE_VERIFIED` bleibt `none`, `productionRelease = false`.
9. **Governance unverändert:** STOP bleibt aktiv, Controller/Supervisor gestoppt, kein Deployment/Publishing/Paid-Provider/24/7.

### 11.3 Abnahmekriterien für die spätere Ausführung

- Remote-SHA == lokaler HEAD; PR existiert, kein Draft; Merge regulär (kein Admin).
- Alle verpflichtenden Checks SUCCESS auf dem exakten PR-Head; Post-Merge-CI SUCCESS auf dem Merge-Commit.
- `origin/main` == lokales `main` == Merge-SHA; Arbeitsbaum sauber.
- Keine Merge-Konflikte, kein fremder Arbeitsstand verworfen.
- Nachweisdateien unter `docs/testing/evidence/phase-l/` unverändert; kein Secret-Wert in PR-Body, Logs oder Statusdateien.

## Ergänzung 2026-12-08 — Owner Cockpit / P0

Separater Integrationskandidat; historische K-Abnahme bleibt unverändert. Vor Code-PR aktuelle main-SHA/Merge-Base, Diff und lokale Sicherungen prüfen, Design/API/Funktionserhalt und aktuelle QA inklusive DB/RLS nachweisen; OWNER_COCKPIT_FINAL_ACCEPTANCE.md erstellen. Fehlende Voraussetzungen BLOCKED. Push, Code-PR, Merge und Deployment getrennt freigeben. P1–P3 siehe MASTER_ROADMAP_POST_K.md; dieses Dokument autorisiert keine Ausführung.
