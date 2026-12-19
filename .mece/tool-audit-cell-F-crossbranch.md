# TOOL-AUDIT-F — Cross-Branch-Delta (READ-ONLY)

- **Task-ID:** `TOOL-AUDIT-F` | **Zelle:** F (MECE, Tool & Runtime Reality Audit, separates Auditpaket)
- **Status:** FERTIG (read-only geprüft; keine Codeänderung, keine Builds/Tests, kein Checkout/Fetch/Merge/Commit)
- **Scope dieser Datei:** ausschließlich `.mece/tool-audit-cell-F-crossbranch.md`
- **Datum/Refs verifiziert:** 2026-12-18, lokale Refs wie unten (dirty Worktree/untracked ausdrücklich **nicht** als Branch-Implementierung gewertet)

## 0. Referenz-Verifikation (selbst geprüft)

| Ref | Full-HEAD (short) | Subjekt (Tip) | Beziehung |
|---|---|---|---|
| `integration/ugc-canonical` = KANON | `905235e` | `test(agnes): make S04-03 suite self-contained (env before import)` | `origin/main..KANON` = **32**, `KANON..origin/main` = 0 → KANON = MAIN +32 bestätigt |
| `origin/main` = MAIN | `f5025c5` | Merge PR #161 (package-02-auditevent-rls) | in KANON (ancKANON=YES) |
| `feature/dashboard-pixel-perfect-reference` = AKTUELL | `5e8f8a4` | Merge PR #126 (p0-stop-kill-switch) | ancKANON=YES, ancMAIN=YES, onlyBranch vs KANON = **0** |

- Lokale Branches gesamt: **78** (`git branch --format=... | wc -l`). Davon **27 mit onlyBranch>0 vs KANON** — Zelle-A-Zahl exakt reproduziert.
- Remote-Branches: 90. Alle remote only>0 wurden gelistet; tool-relevant im Detail geprüft: `origin/feat/frontend-design-main-integration`, `origin/feature/hf-01-supply-chain-audit`, `origin/feature/k2-mcp-cgroup-limits`, `origin/feature/ai-producer-import`, `origin/fix/quality-checksum-fail-closed`, `origin/feature/password-recovery`, `origin/feature/dashboard-fullstack-wiring`, `origin/integration/clipforge-*`, `origin/feature/phase-l` (s. §5/§6). Übrige Remote-only-Branches nur per `rev-list --count`+Log-Subject gesichtet, keine vollständige Datei-Inventur (methodische Grenze, §7).

## 1. Gegenprüfung Zelle-A-Behauptung (merge-base --is-ancestor, exakt)

**Alle 7 Aussagen BESTÄTIGT:**

| SHA | in KANON? | in MAIN? | onlyBranch (KANON..SHA) | behind (SHA..KANON) |
|---|---|---|---|---|
| `ccdbfd2` (feature/hf-production-engine) | **YES** | NO | 0 | 7 |
| `a501c52` (feature/hyperframes-workspace-budget-reservation) | **YES** | NO | 0 | 9 |
| `2ded581` (feature/hf-02-resource-governance) | **YES** | NO | 0 | 13 |
| `b3954136`/`b395413` (feature/hf-02-resource-governance-b3954136) | **YES** | NO | 0 | 12 |
| `70aa819` (feature/hf-02-resource-governance-a501c522) | **NO** | NO | 1 | 9 |
| `13c3f1b` (feature/hf-03-local-skills) | **NO** | NO | 1 | 13 |
| `e8ac4f8` (feature/hf-04-json-schemas-20261216) | **NO** | NO | 2 | 12 |

**Wichtige Inhalts-Nuance (Blob-Vergleich `ref:<pfad>` vs `KANON:<pfad>`):** „Nicht ancestor“ ≠ „Inhalt fehlt in KANON“:
- `70aa819`: alle 6 Unique-Dateien **blob-identisch** in KANON (`src/hyperframes-resource-governance.ts`, `src/hyperframes-runtime.ts`, `src/hyperframes-sandbox.ts` + 3 Tests). `git diff KANON..70aa819` für diese 6 Dateien = leer.
- `e8ac4f8`/`b328731`: alle 20 Unique-Dateien **blob-identisch** in KANON (13× `contracts/hyperframes/v1/*.schema.json`+`index.json`, `scripts/generate-hf-contract-schemas.ts`, `src/render-pipeline-contracts.ts`, Fixtures, `tests/render-pipeline-contracts.test.ts`, `package.json`).
- `13c3f1b`: 11/14 Dateien blob-identisch in KANON (Manifest + 10× `skills/hyperframes/skills/*/SKILL.md`); divergent nur `skills/hyperframes/README.md` (ls-tree: **nur in Branch**, fehlt in KANON), `tests/hyperframes-skills.test.ts` (DIFF), `docs/autonomous-build/STATE.md` (DIFF).

## 2. Methodik (warum `diff KANON..branch` allein irreführend wäre)

Pro Branch vier Größen: (a) `merge-base --is-ancestor` → KANON/MAIN; (b) `rev-list --count KANON..ref` (onlyBranch) und umgekehrt (behind); (c) **only-tree** = `comm -13 <(ls-tree KANON) <(ls-tree ref)` — Pfade im Branch-Baum, die im KANON-Baum fehlen; (d) **unique-commit-files** = `diff --name-only <merge-base>..ref` — was die nicht-in-KANON-Commits selbst eingeführt/verändert haben. Ein hinter KANON weit zurückliegender Branch zeigt unter `diff KANON..ref` massenhaft „gelöschte“ KANON-Dateien — das ist **kein** Only-in-Branch-Bestand, sondern Rückstand (z. B. `feature/second-production-quality`: 211 behind). Reife nur aus Commit-Subjects/Dateinamen, keine Laufzeit- oder Testaussage.

## 3. DO-NOT-REBUILD (kompakt — Branch + HEAD + Schlüsseldateien)

### 3a. Bereits in KANON enthalten — nicht neu bauen, KANON ist Quelle
- **HyperFrames-Engine/Governance:** `feature/hf-production-engine` `ccdbfd2` ∈KANON, 0 only. KANON-Bestand: `src/hyperframes-{contract,ffprobe,freeonly-guard,manifest,render,resource-governance,runtime,sandbox}.ts` (8), `scripts/hf-benchmark.mjs`, `contracts/hyperframes/v1/*` (13).
- **HF-02-Familie:** `feature/hf-02-resource-governance-b3954136` `b395413` ∈KANON; `feature/hf-02-resource-governance` `2ded581` ∈KANON (Tip-Subject „HF-04: add versioned render pipeline contracts + fixtures“); `feature/hyperframes-workspace-budget-reservation` `a501c52` ∈KANON.
- **Budget-Reservation/Financial (KANON-Bestand):** `prisma/migrations/20261213030000_budget_reservations`, `20261213010000_cross_business_revenue`, `20261213020000_cross_business_cost_buckets`, `20261213040000_financial_engine_completion`, `src/financial-engine.ts`, `src/cross-business-margin.ts`, `src/revenue-read-model.ts` (alle im KANON-Baum; `src/*budget*` als eigener Service **in geprüften Refs nicht gefunden** — Budget-Logik liegt über Financial-Engine/Migrations verteilt).
- **Skills-Bibliothek (KANON-Superset, 33 Dateien):** `skills/hyperframes/{animation,asset-processing,audio-subtitles,error-diagnosis,quality-check,recovery,render-optimization,storyboard-scene-planning,video-composition}/(SKILL.md+manifest.json)`, `skills/hyperframes/schemas/skill-{budget,manifest,permissions}.schema.json`, `registry.json`, `manifest.json` **plus** `skills/hyperframes/skills/{audio-sync,composition,longform-video,motion-graphics,qa,subtitles,timeline,transitions,typography,vertical-video}/SKILL.md`.
- **Remotion:** `integration/package-02-remotion-contract` `913aee9` ∈MAIN ∈KANON (0 only, 69 behind): `src/remotion-render.ts`, `src/remotion-templates.ts`.
- **Agnes:** KANON-Bestand `src/agnes-media.ts`, `src/agnes-video-service.ts`, `src/video/agnes.ts`.
- **ClipForge/Video:** KANON-Bestand `src/video/clipforge{,-approval,-draft,-policy}.ts`; `origin/integration/clipforge-approval-preflight` `d485144` + `origin/integration/clipforge-production-policy` `6e21db9`: beide ∈KANON, 0 only (nur Doc-Subjects „record … scope/prerequisites“).
- **Browser-Gateway:** KANON-Bestand `src/browser-gateway.ts`, `browser-runtime-host/{server.mjs,cdp-server.mjs,package.json}`.
- **STOP/Security + Media:** `integration/package-01-security-media`-Basis, `src/stop-gate.ts` im KANON-Baum (s. Variante §5); `integration/package-02-auditevent-rls` `ce3b350`, `package-02-rls-affiliate` `18577ad`, `package-02-historical-upgrade-fixture` `5975db8`: alle ∈MAIN ∈KANON, 0 only.
- **Prisma-Migrations (KANON):** 76 Migrationspfade inkl. `20261210160000_agnes_studio_foundation`, `20261216160000_agnes_studio_rls`, ClipForge-/Remotion-Jobtypen, Media-Buffer (`20261210000000_media_buffer_atomic_reservations`).
- **HF-CI:** `fix/hf-ci-type-errors` `686fee4` ∈KANON (0 only, 19 behind); `audit/hf-01-hyperframes-security` `f5025c5` = MAIN selbst.
- **Package-01-Cluster:** `package-01-{affiliate-dedupe e60a0ce, auth-session-timeout 206b10b, clipping-contract f908e4a, job-engine-safety 8df3894, o9-attribution f777604, o9-hardening ddaf1ce, o9-reconciliation 4759dbd, rights-integrity-hardening c3353c3, rights-manifest 5c1b15d, stop-fix-v2 3eee040, db-recovery-v2 cdc96f7}`: alle ∈MAIN ∈KANON, 0 only.

### 3b. Commit NICHT in KANON, Inhalt aber bereits blob-identisch in KANON — nicht neu bauen, nicht blind cherry-picken
- `feature/hf-02-resource-governance-a501c522` **`70aa819`** (1 only-Commit „HF-02: enforce cgroup-v2 resource governance“, 6 Dateien, s. §1) — durch `ccdbfd2`-Linie (≈14h späterer Merge-Base `a501c52`) inhaltlich in KANON abgedeckt.
- `feature/hf-04-json-schemas-20261216` **`e8ac4f8`** (2 only-Commits `b328731`+`e8ac4f8`, 20 Dateien, s. §1) — durch `2ded581` (HF-04) inhaltlich in KANON abgedeckt.

### 3c. Echte Only-in-Branch-Dateien (Pfade fehlen im KANON-Baum; trotzdem nur nach Owner-Sichtprüfung übernehmen, §5)
- **`feature/hf-03-local-skills` `13c3f1b`** (1 only): `skills/hyperframes/README.md` (einzige only-tree-Datei).
- **`feature/second-production-quality` `f7bc064`** (1 only, 211 behind, Mega-Commit 174 Dateien): `my-video/**` (Remotion-App: `remotion.config.ts`, `src/{Composition,NewComposition,Root,UgcOsTrailer}.tsx`, 19× `src/templates/*.tsx`, `public/assets/**`, `package.json`), `public/clipforge-studio.{html,css,js}`, `public/studio/remotion/index.html`, `config/budget-profiles.inactive.json` (Status `INACTIVE_TEMPLATE`, „Keine Kostenausgaben, keine Genehmigung erteilt“ lt. Datei-Header), `src/{audio-mux,autonomous-runner-state,budget-enforcement,remotion-adapters}.ts`, `src/video/{clipforge-adapter,provider-router}.ts`, `scripts/{master-execution-controller.mjs,selftest,validate-…state.mjs,agnes-runtime.sh,remotion-small-render.ts,segmented-render.ts,quality-gate-2.mjs,…}` (z. T. Varianten älterer Stände, s. §5), `Quality-Gate-Report.json`, `docs/testing/evidence/2026-12-14-final/{Audio-Report,Rights-Manifest}.json` — **Warnung: Branch-Baum enthält `node_modules`, `my-video/node_modules`, `UGC-SECOND-PRODUCTION-videos.zip` (Artefakte, keine Quell-Übernahme ohne Bereinigung).**
- **`feat/frontend-design-main-integration` lokal `b4fd534`** (6 only, 199 behind): einzige only-tree-Datei `docs/deployment/VERCEL_RENDER_NEON_PRODUCTION_INTEGRATION.md`; Rest = Inhalts-Varianten von `public/{app.js,dashboard.js,dashboard.css,index.html}` + 5 Testdateien.
- **`feature/phase-l` `045b7da`** (3 only, 456 behind; identischer HEAD wie `backup/wip-phase-l-local-commit-2026-12-09`): only-tree `browser-runtime-host/download.{mjs,d.mts}`, `src/data-export.ts`, `tests/{browser-host-download,privacy-export,retention-lifecycle,tiktok-account-lifecycle}.test.ts`; Varianten u. a. `src/browser-gateway.ts`, `src/data-governance.ts` (letztere *auch* in KANON, inhaltlich divergent).
- **Remote-only, tool-relevant:** `origin/feature/hf-01-supply-chain-audit` `3269480` (2 only): `.github/workflows/hf-01-audit.yml`, `scripts/hyperframes/{audit-inventory.mjs,audit-supply-chain.sh}` (alle 3 only-tree). `origin/feature/dashboard-fullstack-wiring` `3963f04` (3 only): 7× Root-Docs (`API_CONTRACT_INVENTORY.md`, `DASHBOARD_{ACCEPTANCE_REPORT,ARCHITECTURE,REMAINING_BLOCKERS,SECURITY_REPORT}.md`, `FRONTEND_BACKEND_WIRING_MATRIX.md`, `UI_COMPONENT_INVENTORY.md`). `origin/feature/k2-mcp-cgroup-limits` `00a1649` (4 only): **keine** only-tree-Datei — `src/mcp-cgroup-limits.ts`+Test existieren auch in KANON, nur inhaltlich divergent (Diff KANON..ref: 3 Dateien, −87/+26).
- **`docs/a-z-reconstruction` `7d48eaa`** (4 only): 7 Doku-Dateien (`ROADMAP-A-Z.{md,json}`, `PHASE-EVIDENCE-MATRIX.md`, `OPEN-WORK-PACKAGES.md`, `NEXT-ACTIONS.json`, `PARALLEL-AGENT-REGISTRY.json`, `INTEGRATION-STATUS.md`) — nicht Tool-Code.

## 4. Cluster-Inventur (nur-in-Branch vs KANON)

| Cluster | In KANON vorhanden (Auswahl) | Nur in anderen Branches / divergent |
|---|---|---|
| HyperFrames | §3a Engine+Contracts+Benchmark | `70aa819`/`e8ac4f8` inhaltlich identisch (§3b); `fix/hf-ci-unused-os f6e5cd1` (1 only, 1 gelöschte Zeile in `scripts/hf-benchmark.mjs`) — KANON-Blob divergent (`SIZE_SETS` inkl. `[1920,1080]`), **Variante, kein Neuaufbau** |
| Remotion | `src/remotion-{render,templates}.ts`, Migrations-Jobtyp | `f7bc064`: `my-video/**` only-tree + `src/remotion-adapters.ts` only-tree; `src/remotion-render.ts` divergent (Variante). `origin/feature/ai-producer-import bcfa90a` (1 only): keine only-tree, nur Varianten (`src/api-integration-center/catalog.ts` u. a.) |
| Agnes | `src/agnes-{media,video-service}.ts`, `src/video/agnes.ts` | Nur `scripts/agnes-runtime.sh` (in `f7bc064`-Baum only-tree) + divergente `src/index.ts`-Varianten. Kein Only-Agnes-Service in geprüften Refs gefunden |
| ClipForge/Video | `src/video/clipforge*.ts` (4) | `f7bc064`: `src/video/clipforge-adapter.ts`, `src/video/provider-router.ts`, `public/clipforge-studio.*` only-tree |
| FFmpeg/Media-Buffer | `src/hyperframes-ffprobe.ts`; Migrations `…media_buffer_atomic_reservations`, ClipForge-Jobtyp | In `f7bc064` unique-Dateien: `media-buffer-{policy,reservations}` blob-**SAME** wie KANON. Kein neuer FFmpeg-Only-Pfad in geprüften Refs gefunden (nur „nicht gefunden“, §7) |
| Browser-Gateway | `src/browser-gateway.ts`, `browser-runtime-host/*` (4) | `feature/phase-l`-Linie: `browser-runtime-host/download.*` only-tree; `src/browser-gateway.ts` divergent. `origin/feature/phase-l 248ad8e` führt dieselben Unique-Dateien |
| Financial/Budget | `src/financial-engine.ts`, Migrations-Kette §3a | `f7bc064`: `config/budget-profiles.inactive.json` (inaktiv!), `src/budget-enforcement.ts` only-tree; `src/cross-business-margin.ts`/`financial-engine.ts` blob-SAME |
| Skills | 33 Dateien, 2 Layouts (§3a) | `13c3f1b`: `skills/hyperframes/README.md` only-tree, Test divergent |
| Frontend/Owner-Cockpit | (AKTUELL=KANON-ancestor; `public/*` in KANON) | `b4fd534`/`origin 4ae527f`: `VERCEL_RENDER_NEON…md` only-tree, `public/*`-Varianten; `045b7da`: `data-export.ts` only-tree |
| STOP/Security | `src/stop-gate.ts` in KANON | `package-01-security-media f030abe` (1 only): `src/stop-gate.ts` blob-SAME, `tests/stop-gate-path.test.ts` divergent — Branch-Version **fehlt** der in KANON vorhandene ENOTDIR-Fail-closed-Test (Diff-Richtung geprüft). `origin/fix/quality-checksum-fail-closed 41a55cf` (3 only): keine only-tree, Varianten `src/quality-gate.ts`+Tests |
| Prisma-Migrations | 76 Pfade (§3a) | `package-01-db-recovery 20ffb0a` (1 only) + `-v2 cdc96f7` ∈KANON: beide restaurieren dieselben 2 Migrationsdateien (`20261128020000_phase_j_runtime`, `20261204000000_studio_projects`) — KANON-Blobs SAME. `origin/feature/password-recovery 0944113`: Migration `20261209213000_password_reset_tokens` in Unique-Dateien, **nicht** only-tree-geprüft als KANON-fremd behauptet (nur Varianten-Einstufung §5) |

## 5. DUPLICATE/VARIANT — gleiche Themen, divergierende Heads (KEINE Auswahl getroffen — Owner-Entscheid nötig)

1. **hf-02-Familie:** `b395413` (Skeleton, ∈KANON) → `a501c52` (∈KANON, identischer HEAD wie Branch `feature/hyperframes-workspace-budget-reservation`) → `ccdbfd2` (∈KANON) vs. `70aa819` (nicht ancestor, aber blob-identisch zu KANON) vs. `2ded581` (∈KANON, trägt HF-04-Subject). Dazu `fix/hf-ci-type-errors 686fee4` ∈KANON. **Owner-Entscheid:** kanonische Governance-Linie dokumentieren; *kein* Rebuild nötig (Inhalte in KANON).
2. **hf-03 vs KANON-Skills:** `13c3f1b`-Layout `skills/hyperframes/skills/*` ist in KANON **zusätzlich** zum Layout `skills/hyperframes/<skill>/*` vorhanden → KANON ist Vereinigungsmenge. Offen: `README.md`+`tests/hyperframes-skills.test.ts` aus `13c3f1b` übernehmen oder KANON-Teststand behalten? **Owner-Entscheid.**
3. **hf-04:** `e8ac4f8` (2 Commits, nicht ancestor) vs. `2ded581` (HF-04-Subject, ∈KANON) — Inhalte blob-identisch. **Owner-Entscheid:** nur noch formale Herkunft dokumentieren, kein Port nötig.
4. **db-recovery:** `integration/package-01-db-recovery 20ffb0a` (nur dieser Branch, 1 only, 140 behind) vs. `-v2 cdc96f7` (∈MAIN ∈KANON) — gleiches Subject, gleiche 2 Dateien, KANON-Blobs SAME. **Owner-Entscheid:** `-v2`/KANON-Stand ist Referenz; 20ffb0a als Duplikat behandeln (keine Auswahl durch diese Zelle).
5. **workspace-isolation:** `package-01-workspace-isolation 56461a8` (1 only, Datei blob-SAME in KANON) vs. `package-01-workspace-isolation-tests 7b6a329` (∈KANON). **Owner-Entscheid** wie (4).
6. **frontend-design:** lokal `feat/frontend-design-main-integration b4fd534` (6 only vs KANON) ist **ancestor von** `origin/feat/frontend-design-main-integration 4ae527f` (25 only vs KANON, 19 vor lokal). Gleiche only-tree-Datei, divergierende `public/*`-Stände. **Owner-Entscheid:** welcher Stand (lokal/origin/KANON) gilt — Herkunft prüfen, nicht neu bauen.
7. **phase-l:** `feature/phase-l 045b7da` = `backup/wip-phase-l-local-commit-2026-12-09 045b7da` (identischer HEAD) vs. `origin/feature/phase-l 248ad8e` (2 only; Unique-Dateien weitgehend gleich, u. a. `download.*`, `data-export.ts`) vs. `feature/phase-l-completion 5e8f8a4` (=AKTUELL, ∈KANON/MAIN). **Owner-Entscheid** erforderlich, bevor `download.*`/`data-export.ts` portiert wird.
8. **second-production:** `f7bc064` (1 Mega-Commit, 211 behind) vs. KANON-Entwicklung (u. a. `remotion-render.ts`, `browser-gateway.ts`, `engine.ts`, `index.ts` divergent; Migrations- und Media-Buffer-Dateien blob-SAME). **Owner-Entscheid** pro Cluster (my-video / budget-enforcement / clipforge-studio separat sichten); Branch enthält Artefakte (node_modules/zip) — keinesfalls roh übernehmen.
9. **password-recovery:** lokal `feature/password-recovery 56505a1` (1 only, ancestor von origin) vs. `origin/feature/password-recovery 0944113` (6 only): Unique-Dateien `lib/auth.ts`, `prisma/schema.prisma`, `src/index.ts`, `tests/password-recovery.test.ts`, Migration `20261209213000_password_reset_tokens`. **Owner-Entscheid** (nicht Teil des Kern-Tool-Audits, nur vermerkt).
10. **hf-ci:** `686fee4` ∈KANON vs. `f6e5cd1` (nicht ∈KANON, 1-Zeilen-Variante in `scripts/hf-benchmark.mjs`, KANON-Blob divergent). **Owner-Entscheid:** KANON-Stand behalten oder Import-Fix formal porten (kein Neuaufbau).
11. **stop-gate:** `package-01-security-media f030abe` (nicht ∈KANON) vs. KANON-Stand: `src/stop-gate.ts` identisch, Teststand in KANON *umfassender* (ENOTDIR-Case). **Keine Rebuild-Empfehlung; Owner-Entscheid** nur für den Test-Unterschied.

## 6. Backup-Branches (nur gelistet, nicht bewertet)

21 lokale `backup/*`: `backup/local-phase-f-2026-11-26`, `backup/local-phase-f3-2-before-merge`, `backup/local-phase-f4-integration`, `backup/pre-phase-g-continuation`, `backup/pre-remediation-20261210T000703Z`, `backup/stash-0…`, `backup/stash-1…`, `backup/stash-2…`, `backup/stash-3…`, `backup/stash-4…`, `backup/stash-5…`, `backup/stash-6…`, `backup/stash-7…`, `backup/stash-8…`, `backup/stash-9…`, `backup/stash-10…`, `backup/stash-11…`, `backup/ugc-os-full-local-snapshot-2026-12-09`, `…-20261209-153608`, `…-20261209-153747`, `backup/wip-phase-l-local-commit-2026-12-09` (HEAD = `feature/phase-l`, s. §5.7). Sieben `backup/stash-*` + beide September-Snapshots haben own-only-Commits vs KANON (Zählung §0) — gem. Auftrag **nicht** als Implementierung ausgewertet.

## 7. Lücken (methodisch sauber formuliert)

- „In den **geprüften** Refs (78 lokale + in §0 genannte Remote-Refs) **nicht gefunden**“: eigenständiger `src/*budget*`-Service; neue FFmpeg-Only-Pfade jenseits `hyperframes-ffprobe.ts`; neuer Agnes-Only-Service jenseits der KANON-Dateien in §3a. Das ist **keine** Nichtexistenz-Aussage für ungeprüfte Remote-Refs, untracked Worktree-Dateien oder spätere Stände.
- Remote-Branches ohne Tool-Bezug wurden nur per Subject/Count gesichtet (Liste in §0), nicht dateiweise inventarisiert; vollständig inventarisiert sind alle lokal only>0-Branches mit Tool-Bezug sowie die in §3c/§5 genannten Remote-Branches.
- Keine Aussage zu Laufzeit/Reife jenseits Subject+Dateiname (keine Builds/Tests ausgeführt, gem. Auftrag verboten). Blob-Gleichheit wurde nur für Unique-Dateien der §1-Branches und punktuell (§4) geprüft; bei `f7bc064`/`045b7da` ist „DIFF_CONTENT“ ohne Richtungs-/Zeitprüfung nicht als „besser/schlechter“ zu lesen.

## 8. Evidence (ausgeführte Kommandos, alle exit 0 außer noted)

`git rev-parse` (KANON/MAIN/AKTUELL), `git branch -a/-r --format`, `git merge-base --is-ancestor` (je SHA×KANON/MAIN), `git rev-list --count KANON..ref` + umgekehrt für alle 78 lokalen + tool-relevante Remote-Branches, `git ls-tree -r --name-only` (comm only-tree), `git diff --name-only/--stat <merge-base>..ref` + `git diff KANON..ref -- <dateien/leer>`, Blob-Vergleich via `git rev-parse ref:<pfad>`, `git log --oneline/-1`. Verbotene Aktionen (checkout/fetch/merge/commit/Builds/Tests) wurden **nicht** ausgeführt. Verbleibendes Risiko: einzige-Source-of-Truth bleibt HEAD-Stand; Inhaltsbewertung der Varianten (§5) erfordert Owner-Sichtung der Diffs, keine Automatik.

**Remaining Findings:** §5 Varianten (11 Owner-Entscheid-Punkte, keine davon „neu bauen“). **Blocker für diesen Audit:** keine. **Empfohlene nächste Aktion (Orchestrator/Owner):** §3a/§3b als „vorhanden — nicht neu bauen“ in der Gesamt-Synthese führen; §5-Entscheidungen (v. a. second-production-Cluster-Sichtung, phase-l-Pfade, hf-03-README/Test) separat freigeben.
