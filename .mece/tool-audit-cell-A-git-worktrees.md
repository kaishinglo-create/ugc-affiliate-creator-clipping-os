# TOOL-AUDIT-A — Git-/Branch-/Worktree-Reality-Audit (READ-ONLY)

- Task-ID: `TOOL-AUDIT-A`
- Zelle: MECE-Zelle A (Git-/Branch-/Worktree-Reality-Audit)
- Modus: READ-ONLY. Keine Codeänderungen, keine git-Schreiboperationen
  (kein checkout/reset/clean/prune/stash/commit/push/merge/fetch,
  kein Worktree anlegen/löschen/prune). Einzige geschriebene Datei:
  diese Zelldatei `.mece/tool-audit-cell-A-git-worktrees.md`.
- Snapshot-Hinweis: Alle Dirty-Zählungen wurden **vor** dem Schreiben
  dieser Zelldatei erhoben. Das Schreiben dieser Datei selbst erhöht
  den Haupt-Worktree-Porcelain-Zähler danach um mindestens 1
  (untracked, `.mece/tool-audit-cell-A-git-worktrees.md`).
  Parallele Zellen/Agenten können Zähler ebenfalls bewegen —
  Zähler sind Momentaufnahmen der unten gelisteten Befehle.
- Definitionen im Audit:
  - `KANON` = `integration/ugc-canonical` @ `905235e`
    (`905235ee2676fa8c9d842e7d766848268cfdbc38`), Vorgabe des Parents.
  - `origin/main` = `f5025c5`
    (`f5025c57ac068ea0a77720d1382e4be44bf04e7d`), lokaler Remote-Ref
    (kein Fetch in diesem Audit — Aktualität gegenüber GitHub unbekannt).
  - `inKANON=Y` ⇔ `git merge-base --is-ancestor <branch> integration/ugc-canonical`
    Exit 0. `inOrigin=Y` analog mit `origin/main`.
  - `onlyBranch` = `git rev-list --count KANON..<branch>` (nur in Branch),
    `onlyKANON` = `git rev-list --count <branch>..KANON` (nur in KANON).

---

## 1. Kanonischer Integrations-Worktree: Anspruch vs. physische Realität

### 1.1 Anspruch in Repo-Docs/State (gefunden)

| Quelle | Behauptung (sinngemäß/wörtlich) | Herkunfts-Status der Quelle selbst |
|---|---|---|
| `UGC_OS_MASTER_EXECUTION_STATE.json` → `meta` | branch=`feature/dashboard-pixel-perfect-reference`, head=`5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f`, `worktreeDirty=true`; `generatedAt=2026-12-09T20:57:09+01:00`, `updatedAt=2026-12-13T01:21:10.782Z`, `stateRevision=304`. **Kein** Eintrag `integration/ugc-canonical`, `905235`, `orchestrator-v32` oder `full-recon` (grep-count je 0, Exit 1). | Datei ist im Haupt-Worktree **untracked** (`?? UGC_OS_MASTER_EXECUTION_STATE.json`, `git ls-files` leer) — also *untracked-dirty-only*, nicht committet auf dem aktuellen Branch. |
| `docs/planning/` (grep `canonical\|orchestrator-v32\|full-recon\|905235`) | Keine Worktree-/Branch-Kanon-Behauptung gefunden. Nur unverwandte Treffer: `dependencyModel/canonical = task.dependencies…` in `docs/planning/master-completion-blueprint/*.json` und „canonical viewports“ in `CROSS_BUSINESS_CONCRETE_TASKS.json`. | — |
| `audit/v401/IMPLEMENTATION-REPORT.md:5` | „Primary integration worktree (per task): `~/ugc-worktrees/orchestrator-v32-20261216T2105Z` (`integration/orchestrator-v32-20261216T2105Z` @ `905235e`, dirty)“ | **Untracked** im Haupt-Worktree (`?? audit/v401/`, `git ls-files` leer für diese Datei) — *untracked-dirty-only*. |
| `audit/v401/V41-EXECUTION-PACKET.md:4,8` | „canonical integration worktree“; „Confirm primary worktree: `~/ugc-worktrees/orchestrator-v32-20261216T2105Z`“ | Ebenfalls untracked (`?? audit/v401/`). |
| `audit/v401/CANONICAL-INTEGRATION-MATRIX.md` (grep-Treffer Z.5–12) | Orchestrator-v32 als Ziel lokaler Importe aus Main u. a. (Remotion-Route, CSS-Override, PARTIAL/NOT DONE). | Untracked `audit/v401/`. |
| `audit/integration-execution/2026-12-16-1813/INT01-FREEZE.md:21` | `/tmp/opencode/full-recon-20261216` (fremd) @ `905235ee`, untracked `.vitest/`, `tests/probe-import.test.ts` — „fremde Integrationsarbeit, nicht angefasst“ (Freeze-Zeitpunkt 2026-12-16 18:23). | **Untracked** im Haupt-Worktree (`?? audit/integration-execution/`). |
| `.mece/SYNTHESIS.md` (grep-Treffer, u. a. Z.25, 33, 65, 116, 156, 186) | Historische Snapshots: Basis `f5025c5`, Worktree `/tmp/opencode/full-recon-20261216` mit Sprint-04-Commits bis `905235e` (+32 vs. origin/main); später B=`~/ugc-worktrees/orchestrator-v32…` (905235e), dort u. a. „dirty=71“ (Z.186) bzw. „51 Eintraege“ (Z.156); „44 Worktrees / 36 prunable“ (Z.75). | Datei ist getrackt (`git ls-files` trifft), aber im Haupt-Worktree **modified** (` M .mece/SYNTHESIS.md`) — Werte sind historische Snapshots, keine aktuellen Messwerte. |
| Name `integration/ugc-canonical` | In den durchsuchten Pfaden (`docs/`, `audit/v401`, `audit/integration-execution`, `.mece`, State-JSON) **kein einziger Texttreffer** für den String `integration/ugc-canonical` (grep -R -l leer). Der Name existiert nur als lokaler Branch-Ref (s. §1.2). | Ref-only, nicht dokumentarisch verankert. |

### 1.2 Physische Realität (gemessen)

| Ref / Kandidat | HEAD | Worktree physisch? | Dirty (porcelain) |
|---|---|---|---|
| `integration/ugc-canonical` | `905235e` (voll: `905235ee2676fa8c9d842e7d766848268cfdbc38`) | **Nein.** Kein Eintrag in `git worktree list --porcelain` (grep `ugc-canonical` Exit 1); `git branch --list` zeigt nur den Ref ohne `+`/Pfad. | n/a — kein Checkout existiert. Jede „dirty“-Aussage zu diesem Ref wäre frei erfunden. |
| `integration/orchestrator-v32-20261216T2105Z` | `905235e` (identischer Voll-Hash) | **Ja:** `/home/kaishinglo/ugc-worktrees/orchestrator-v32-20261216T2105Z` existiert (`ls -ld` Exit 0). Branch lt. `git -C <pfad> rev-parse --abbrev-ref HEAD` = `integration/orchestrator-v32-20261216T2105Z`. | **183** (vor Schreiben dieser Datei; s. §4: 34 ` M` + 149 `??`) |
| `integration/full-system-reconciliation-20261216` | `905235e` (identischer Voll-Hash) | **Nein:** `/tmp/opencode/full-recon-20261216` fehlt (`ls` Exit 2, „No such file or directory“); Worktree-Registrierung ist `prunable gitdir file points to non-existent location`. | Nicht zählbar (Pfad fehlt). Das in INT01-FREEZE inventarisierte Overlay (`.vitest/`, `tests/probe-import.test.ts`) ist über diesen Pfad **nicht mehr prüfbar**. |
| `origin/main` | `f5025c5` (Merge PR #161, 2026-12-15) | Kein eigener Worktree unter diesem Namen; zwei lokale Branches sitzen auf demselben Commit und sind beide prunable registriert: `audit/hf-01-hyperframes-security` (`/tmp/opencode/hf01-hyperframes`) und `fix/free-models-consolidation-003` (`/tmp/opencode/ugc-final-resume-003`). | n/a (Pfade fehlen/prunable) |
| `feature/dashboard-pixel-perfect-reference` (Haupt-Worktree) | `5e8f8a4` (`5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f`, Merge PR #126, 2026-12-09) | Ja: `/home/kaishinglo/ugc-affiliate-creator-clipping-os`. Aktueller Branch lt. `git branch --show-current`. | **299** (52 ` M` + 247 `??`, 0 staged) — bestätigt Parent-Baseline exakt. |
| `main` (lokal) | `20866bc` | Kein Worktree. Upstream `origin/main [behind 453]`; `rev-list --count main..origin/main` = 453, umgekehrt 0. | n/a |

**Kernbefund §1:** Der Commit `905235e` trägt drei lokale Branch-Namen
(`integration/ugc-canonical`, `integration/orchestrator-v32-20261216T2105Z`,
`integration/full-system-reconciliation-20261216`; rev-list beide Richtungen
je 0). Nur der Orchestrator-Name hat einen existierenden (dirty-183-)
Checkout. Welcher der drei Namen „kanonisch“ ist, ist in den gelesenen
Docs/State **nicht** entschieden dokumentiert — die Docs nennen
abwechselnd den Orchestrator-Pfad (untracked `audit/v401/`) und den
`/tmp/opencode/full-recon`-Pfad (jetzt prunable), nie den Ref-Namen
`integration/ugc-canonical`.

Ferner: `origin/main` ist Ancestor von KANON
(`merge-base --is-ancestor origin/main integration/ugc-canonical` Exit 0;
`integration/ugc-canonical..origin/main` = 0, `origin/main..integration/ugc-canonical` = 32,
Merge-Base = `f5025c5`). KANON ist also `origin/main` + 32 Commits,
**nicht** umgekehrt, und KANON ist **nicht** in `origin/main` enthalten.

---

## 2. Branch-Tabelle (alle 78 lokalen Branches)

Quelle: `git for-each-ref --format=… refs/heads/` (HEAD kurz, Upstream,
Track/ahead-behind wo vorhanden), je Branch
`git merge-base --is-ancestor <b> integration/ugc-canonical` bzw.
`… origin/main` und `git rev-list --count` in beiden Richtungen
gegen KANON (Skript-Loop, Gesamt-Exit 0; s. Evidence E07).
`Worktree=exists:<pfad>` / `fehlt/prunable:<pfad>` / `kein-WT` (Ref ohne
Worktree-Registrierung). `-` bei Upstream = kein Upstream gesetzt.

Zusammenfassung (gemessen): **78** lokale Branches; **51** Tips in KANON
enthalten (`inKANON=Y`), **43** in `origin/main`; **27** Branches haben
`onlyBranch>0` (Unique-Commits gegenüber KANON) — exakt dieselben 27
sind `inKANON=N`.

| Branch | HEAD | Upstream/track | Worktree | inKANON | inOrigin | onlyBranch (KANON..B) | onlyKANON (B..KANON) |
|---|---|---|---|---|---|---|---|
| `audit/hf-01-hyperframes-security` | f5025c5 | origin/main | fehlt/prunable `/tmp/opencode/hf01-hyperframes` | Y | Y | 0 | 32 |
| `backup/local-phase-f-2026-11-26` | 061c391 | - | kein-WT | Y | Y | 0 | 798 |
| `backup/local-phase-f3-2-before-merge` | 17c2cd9 | - | kein-WT | Y | Y | 0 | 775 |
| `backup/local-phase-f4-integration` | 64088ad | - | kein-WT | Y | Y | 0 | 770 |
| `backup/pre-phase-g-continuation` | f3d8820 | - | kein-WT | Y | Y | 0 | 759 |
| `backup/pre-remediation-20261210T000703Z` | 5e8f8a4 | - | kein-WT | Y | Y | 0 | 211 |
| `backup/stash-0-2026-12-09-On_feature_dashboard-pixel-perfect-refer` | 5f37929 | - | kein-WT | N | N | 2 | 211 |
| `backup/stash-1-2026-12-09-On_feature_dashboard-pixel-perfect-refer` | 457e49d | - | kein-WT | N | N | 2 | 211 |
| `backup/stash-10-2026-12-09-On_feature_phase-l__Owner_Cockpit_integr` | 59a67b6 | - | kein-WT | N | N | 6 | 456 |
| `backup/stash-11-2026-12-09-On_feature_phase-j-autonomous-runtime__p` | 899290e | - | kein-WT | N | N | 3 | 736 |
| `backup/stash-2-2026-12-09-On_no_branch__pre-existing` | 803541b | - | kein-WT | N | N | 2 | 277 |
| `backup/stash-3-2026-12-09-On_fix_p0-stop-kill-switch__pre-existing` | d5078bd | - | kein-WT | N | N | 3 | 277 |
| `backup/stash-4-2026-12-09-On_fix_p0-stop-kill-switch__STOP_impleme` | d2626fd | - | kein-WT | N | N | 3 | 277 |
| `backup/stash-5-2026-12-09-WIP_on_feature_password-recovery__eac916` | 0548094 | - | kein-WT | N | N | 2 | 277 |
| `backup/stash-6-2026-12-09-On_integration_owner-cockpit-integration` | 3c0f7c5 | - | kein-WT | N | N | 3 | 277 |
| `backup/stash-7-2026-12-09-On_integration_owner-cockpit-integration` | 478b1dc | - | kein-WT | N | N | 3 | 287 |
| `backup/stash-8-2026-12-09-On_integration_owner-cockpit-integration` | 43ea761 | - | kein-WT | N | N | 3 | 485 |
| `backup/stash-9-2026-12-09-On_integration_owner-cockpit-integration` | 0317d4d | - | kein-WT | N | N | 3 | 485 |
| `backup/ugc-os-full-local-snapshot-2026-12-09` | fd0acca | - | kein-WT | N | N | 1 | 211 |
| `backup/ugc-os-full-local-snapshot-20261209-153608` | 5e8f8a4 | origin/backup/ugc-os-full-local-snapshot-20261209-153608 [gone] | fehlt/prunable `/tmp/ugc-os-snap` | Y | Y | 0 | 211 |
| `backup/ugc-os-full-local-snapshot-20261209-153747` | cd91410 | - | kein-WT | N | N | 1 | 211 |
| `backup/wip-phase-l-local-commit-2026-12-09` | 045b7da | - | kein-WT | N | N | 3 | 456 |
| `docs/a-z-reconstruction` | 7d48eaa | origin/main [ahead 4] | fehlt/prunable `/tmp/opencode/roadmap-a-z` | N | N | 4 | 32 |
| `docs/phase-k-github-integration-status-2026-11-30` | c20e3d3 | - | kein-WT | Y | Y | 0 | 486 |
| `feat/frontend-design-main-integration` | b4fd534 | origin/feat/frontend-design-main-integration [behind 19] | fehlt/prunable `/tmp/ugc-main-fe` | N | N | 6 | 199 |
| `feature/dashboard-pixel-perfect-reference` | 5e8f8a4 | - | exists `/home/kaishinglo/ugc-affiliate-creator-clipping-os` | Y | Y | 0 | 211 |
| `feature/hf-02-resource-governance` | 2ded581 | - | exists `/home/kaishinglo/ugc-affiliate-creator-clipping-os-hf02` | Y | N | 0 | 13 |
| `feature/hf-02-resource-governance-a501c522` | 70aa819 | - | exists `/home/kaishinglo/ugc-affiliate-creator-clipping-os-hf02-a501` | N | N | 1 | 9 |
| `feature/hf-02-resource-governance-b3954136` | b395413 | - | exists `/home/kaishinglo/ugc-affiliate-creator-clipping-os-hf02-b3954136` | Y | N | 0 | 12 |
| `feature/hf-03-local-skills` | 13c3f1b | - | exists `/home/kaishinglo/hf03-hyperframes` | N | N | 1 | 13 |
| `feature/hf-04-json-schemas-20261216` | e8ac4f8 | - | fehlt/prunable `/tmp/opencode/hf04-json-schemas` | N | N | 2 | 12 |
| `feature/hf-production-engine` | ccdbfd2 | origin/feature/hf-production-engine | fehlt/prunable `/tmp/opencode/hf-prod-engine` | Y | N | 0 | 7 |
| `feature/hyperframes-workspace-budget-reservation` | a501c52 | - | exists `/home/kaishinglo/ugc-affiliate-creator-clipping-os-hf-budget` | Y | N | 0 | 9 |
| `feature/password-recovery` | 56505a1 | origin/feature/password-recovery [behind 5] | kein-WT | N | N | 1 | 277 |
| `feature/phase-g-completion-2026-11-27` | e156e5d | origin/feature/phase-g-completion-2026-11-27 | kein-WT | Y | Y | 0 | 744 |
| `feature/phase-g-live-discovery-clipping` | f3d8820 | origin/feature/phase-g-live-discovery-clipping [gone] | kein-WT | Y | Y | 0 | 759 |
| `feature/phase-h-live-publishing-2026-11-27` | b1ef978 | - | kein-WT | Y | Y | 0 | 740 |
| `feature/phase-i-self-healing-self-improving` | ed0e666 | - | kein-WT | Y | Y | 0 | 737 |
| `feature/phase-j-autonomous-runtime` | ebc621d | - | kein-WT | Y | Y | 0 | 736 |
| `feature/phase-l` | 045b7da | origin/feature/phase-l [ahead 1] | kein-WT | N | N | 3 | 456 |
| `feature/phase-l-completion` | 5e8f8a4 | origin/main [behind 179] | kein-WT | Y | Y | 0 | 211 |
| `feature/second-production-quality` | f7bc064 | origin/feature/second-production-quality | fehlt/prunable `/tmp/opencode/ugc-second-production` | N | N | 1 | 211 |
| `fix/free-models-consolidation-003` | f5025c5 | origin/main | fehlt/prunable `/tmp/opencode/ugc-final-resume-003` | Y | Y | 0 | 32 |
| `fix/hf-ci-type-errors` | 686fee4 | origin/feature/hf-production-engine [behind 12] | fehlt/prunable `/tmp/opencode/hf-ci-fix` | Y | N | 0 | 19 |
| `fix/hf-ci-unused-os` | f6e5cd1 | origin/fix/hf-ci-unused-os | fehlt/prunable `/tmp/opencode/hf-ci-lint-fix` | N | N | 1 | 17 |
| `fix/p0-ai-status-final-acceptance` | 6601a2a | origin/fix/p0-ai-status-final-acceptance [gone] | fehlt/prunable `/tmp/opencode/p0-ai-fix` | Y | Y | 0 | 210 |
| `fix/p0-stop-kill-switch` | b769d82 | origin/fix/p0-stop-kill-switch | kein-WT | Y | Y | 0 | 212 |
| `fix/p03-stop-frontend-consistency` | f6d67c9 | origin/fix/p03-stop-frontend-consistency | fehlt/prunable `/tmp/opencode/p03-stop-frontend` | Y | Y | 0 | 209 |
| `integration/full-system-20261212` | 9a8ba39 | origin/main [behind 108] | fehlt/prunable `/tmp/opencode/ugc-integration-20261212` | Y | Y | 0 | 140 |
| `integration/full-system-reconciliation-20261216` | 905235e | - | fehlt/prunable `/tmp/opencode/full-recon-20261216` | Y | N | 0 | 0 |
| `integration/master-a-t-reconciliation` | d6251d0 | origin/main [behind 112] | fehlt/prunable `/tmp/opencode/ugc-os-integration-master` | Y | Y | 0 | 144 |
| `integration/orchestrator-v32-20261216T2105Z` | 905235e | - | exists `/home/kaishinglo/ugc-worktrees/orchestrator-v32-20261216T2105Z` | Y | N | 0 | 0 |
| `integration/owner-cockpit-integration` | eac916d | - | kein-WT | Y | Y | 0 | 277 |
| `integration/package-01-affiliate-dedupe` | e60a0ce | origin/integration/package-01-affiliate-dedupe | fehlt/prunable `/tmp/opencode/pkg01-affiliate-dedupe` | Y | Y | 0 | 93 |
| `integration/package-01-auth-session-timeout` | 206b10b | origin/integration/package-01-auth-session-timeout | fehlt/prunable `/tmp/opencode/pkg01-auth-session-timeout` | Y | Y | 0 | 129 |
| `integration/package-01-clipping-contract` | f908e4a | origin/integration/package-01-clipping-contract | fehlt/prunable `/tmp/opencode/pkg01-clipping-contract` | Y | Y | 0 | 108 |
| `integration/package-01-db-recovery` | 20ffb0a | origin/main [ahead 1, behind 108] | fehlt/prunable `/tmp/opencode/pkg01-db-recovery` | N | N | 1 | 140 |
| `integration/package-01-db-recovery-v2` | cdc96f7 | origin/integration/package-01-db-recovery-v2 | fehlt/prunable `/tmp/opencode/pkg01-db-recovery-v2` | Y | Y | 0 | 129 |
| `integration/package-01-job-engine-safety` | 8df3894 | origin/integration/package-01-job-engine-safety | fehlt/prunable `/tmp/opencode/pkg01-job-engine-safety` | Y | Y | 0 | 117 |
| `integration/package-01-o9-attribution` | f777604 | origin/integration/package-01-o9-attribution | fehlt/prunable `/tmp/opencode/pkg01-o9-attribution` | Y | Y | 0 | 97 |
| `integration/package-01-o9-hardening` | ddaf1ce | origin/integration/package-01-o9-hardening | fehlt/prunable `/tmp/opencode/pkg01-o9-hardening` | Y | Y | 0 | 88 |
| `integration/package-01-o9-reconciliation` | 4759dbd | origin/integration/package-01-o9-reconciliation | fehlt/prunable `/tmp/opencode/pkg01-o9-reconcile` | Y | Y | 0 | 87 |
| `integration/package-01-rights-integrity-hardening` | c3353c3 | origin/integration/package-01-rights-integrity-hardening | fehlt/prunable `/tmp/opencode/pkg01-rights-integrity-hardening` | Y | Y | 0 | 102 |
| `integration/package-01-rights-manifest` | 5c1b15d | origin/integration/package-01-rights-manifest [gone] | fehlt/prunable `/tmp/opencode/pkg01-rights-manifest` | Y | Y | 0 | 106 |
| `integration/package-01-security-media` | f030abe | origin/main [ahead 1, behind 108] | fehlt/prunable `/tmp/opencode/pkg01-security-media` | N | N | 1 | 140 |
| `integration/package-01-stop-fix-v2` | 3eee040 | origin/integration/package-01-stop-fix-v2 | fehlt/prunable `/tmp/opencode/pkg01-stop-fix-v2` | Y | Y | 0 | 128 |
| `integration/package-01-workspace-isolation` | 56461a8 | origin/integration/package-01-workspace-isolation | fehlt/prunable `/tmp/opencode/pkg01-workspace-isolation` | N | N | 1 | 115 |
| `integration/package-01-workspace-isolation-tests` | 7b6a329 | origin/integration/package-01-workspace-isolation-tests | fehlt/prunable `/tmp/opencode/pkg01-workspace-isolation-tests` | Y | Y | 0 | 113 |
| `integration/package-02-auditevent-rls` | ce3b350 | origin/integration/package-02-auditevent-rls [behind 38] | fehlt/prunable `/tmp/opencode/pkg02-auditevent-rls` | Y | Y | 0 | 71 |
| `integration/package-02-historical-upgrade-fixture` | 5975db8 | origin/integration/package-02-historical-upgrade-fixture | fehlt/prunable `/tmp/opencode/pkg02-upgrade-fixture` | Y | Y | 0 | 71 |
| `integration/package-02-remotion-contract` | 913aee9 | origin/integration/package-02-remotion-contract | fehlt/prunable `/tmp/opencode/pkg02-remotion-contract` | Y | Y | 0 | 69 |
| `integration/package-02-rls-affiliate` | 18577ad | origin/integration/package-02-rls-affiliate | fehlt/prunable `/tmp/opencode/pkg02-rls-affiliate` | Y | Y | 0 | 86 |
| `integration/phase-k-c1-c9-2026-11-30` | 82955e6 | - | kein-WT | Y | Y | 0 | 488 |
| `integration/remediation-main-20261210T000703Z` | d6251d0 | origin/main [behind 112] | fehlt/prunable `/tmp/opencode/ugc-remediation-wt-20261210T000703Z` | Y | Y | 0 | 144 |
| `integration/remediation-main-20261210T000703Z-r2` | d6251d0 | origin/main [behind 112] | fehlt/prunable `/tmp/opencode/ugc-remediation-wt-20261210T000703Z-r2` | Y | Y | 0 | 144 |
| `integration/ugc-canonical` | 905235e | - | kein-WT | Y | N | 0 | 0 |
| `main` | 20866bc | origin/main [behind 453] | kein-WT | Y | Y | 0 | 485 |
| `sync/remote-into-local` | 64088ad | origin/sync/remote-into-local | kein-WT | Y | Y | 0 | 770 |

### 2.1 Auffälligkeiten zu §2 (nur gemessen)

- **Drei Namen, ein Commit `905235e`:** s. §1.2. Weitere Duplikat-HEAD-Gruppen
  (gleiches Kurz-Hash, mehrere lokale Branches, per for-each-ref-Gruppierung):
  `5e8f8a4` ×4 (u. a. Haupt-Branch + `feature/phase-l-completion` +
  2× `backup/…snapshot…`), `d6251d0` ×3, `045b7da` ×2 (`feature/phase-l` +
  `backup/wip-phase-l…`), `64088ad` ×2, `f3d8820` ×2, `f5025c5` ×2 lokal.
- **Die 27 `onlyBranch>0`-Branches** (Unique-Commits vs. KANON, absteigend):
  `backup/stash-10…` 6, `feat/frontend-design-main-integration` 6,
  `docs/a-z-reconstruction` 4, je 3: `backup/stash-11…`, `stash-3…`, `stash-4…`,
  `stash-6…`, `stash-7…`, `stash-8…`, `stash-9…`, `backup/wip-phase-l…`,
  `feature/phase-l`; je 2: `stash-0…`, `stash-1…`, `stash-2…`, `stash-5…`,
  `feature/hf-04-json-schemas-20261216`; je 1: `backup/ugc-os-full-local-snapshot-2026-12-09`,
  `…153747`, `feature/hf-02-resource-governance-a501c522`,
  `feature/hf-03-local-skills`, `feature/password-recovery`,
  `feature/second-production-quality`, `fix/hf-ci-unused-os`,
  `integration/package-01-db-recovery`, `integration/package-01-security-media`,
  `integration/package-01-workspace-isolation`.
  Einzelverifikation (Exit-Codes 1/1 für inKANON/inOrigin) für u. a.
  `70aa819`, `13c3f1b`, `e8ac4f8`, `f7bc064`, `7d48eaa`, `b4fd534`,
  `56461a8`, `20ffb0a`: s. Evidence E08.
- **HF-Stack gegenüber KANON differenziert:** `feature/hf-production-engine`
  (`ccdbfd2`) und `feature/hyperframes-workspace-budget-reservation`
  (`a501c52`) sowie `feature/hf-02-resource-governance` (`2ded581`) und
  `…-b3954136` (`b395413`) sind `inKANON=Y` (nur `inOrigin=N`), d. h. ihre
  Tips sind in KANON enthalten. Dagegen sind `…-a501c522` (`70aa819`, +1),
  `feature/hf-03-local-skills` (`13c3f1b`, +1) und
  `feature/hf-04-json-schemas-20261216` (`e8ac4f8`, +2) **nicht** in KANON.
  Pauschale Aussagen „HF-* absorbiert“ / „HF-* offen“ sind beide falsch.
- **`[gone]`-Upstreams (lokal):** `backup/ugc-os-full-local-snapshot-20261209-153608`,
  `feature/phase-g-live-discovery-clipping`,
  `fix/p0-ai-status-final-acceptance`, `integration/package-01-rights-manifest`
  — Remote-Ref nicht (mehr) vorhanden; lokale Tips trotzdem `inKANON=Y`.
- **Stash-Refs doppelt:** `git stash list` zeigt 12 Stashes
  (`stash@{0}`–`stash@{11}`); dieselben Inhalte sind zusätzlich als
  `backup/stash-0…11-2026-12-09-…`-Branches materialisiert (12 Refs).
  Kein Stash wurde in diesem Audit angefasst/gelöscht.
- Remote (`origin` = github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os,
  URL ohne Credentials gelesen): 90 `refs/remotes/origin`-Refs gezählt
  (inkl. `origin/HEAD` → `origin/main`). Ohne Fetch ist deren Frische unbekannt.

---

## 3. Worktree-Tabelle (46 registrierte Worktrees)

Quelle: `git worktree list --porcelain` (Exit 0), Existenz per
Dateisystem-Check, Dirty nur gezählt (`git -C <pfad> status --porcelain | wc -l`)
für existierende Pfade (Skript-Loop, Exit 0; s. Evidence E09).
`prunable` = Porcelain-Zeile `prunable gitdir file points to non-existent location`.
Gemessen: **46** registriert, **9** physisch existent, **37** fehlend/prunable.
2 davon detached ohne Branch (`ugc-owner-cockpit-acceptance`, `…acceptance2`)
plus 1 detached-prunable (`/tmp/opencode/p03-audit`, HEAD `6601a2a`).

| # | Pfad | Branch/Detached | HEAD | existiert | prunable | dirty-count |
|---|---|---|---|---|---|---|
| 1 | `/home/kaishinglo/ugc-affiliate-creator-clipping-os` | `feature/dashboard-pixel-perfect-reference` | 5e8f8a4 | Y | - | 299 |
| 2 | `/home/kaishinglo/hf03-hyperframes` | `feature/hf-03-local-skills` | 13c3f1b | Y | - | 0 |
| 3 | `/home/kaishinglo/ugc-affiliate-creator-clipping-os-hf-budget` | `feature/hyperframes-workspace-budget-reservation` | a501c52 | Y | - | 9 |
| 4 | `/home/kaishinglo/ugc-affiliate-creator-clipping-os-hf02` | `feature/hf-02-resource-governance` | 2ded581 | Y | - | 0 |
| 5 | `/home/kaishinglo/ugc-affiliate-creator-clipping-os-hf02-a501` | `feature/hf-02-resource-governance-a501c522` | 70aa819 | Y | - | 0 |
| 6 | `/home/kaishinglo/ugc-affiliate-creator-clipping-os-hf02-b3954136` | `feature/hf-02-resource-governance-b3954136` | b395413 | Y | - | 6 |
| 7 | `/home/kaishinglo/ugc-owner-cockpit-acceptance` | (detached) | eac916d | Y | - | 0 |
| 8 | `/home/kaishinglo/ugc-owner-cockpit-acceptance2` | (detached) | 9a83247 | Y | - | 0 |
| 9 | `/home/kaishinglo/ugc-worktrees/orchestrator-v32-20261216T2105Z` | `integration/orchestrator-v32-20261216T2105Z` | 905235e | Y | - | 183 |
| 10 | `/tmp/opencode/full-recon-20261216` | `integration/full-system-reconciliation-20261216` | 905235e | N | ja | n/a (fehlt) |
| 11 | `/tmp/opencode/hf-ci-fix` | `fix/hf-ci-type-errors` | 686fee4 | N | ja | n/a |
| 12 | `/tmp/opencode/hf-ci-lint-fix` | `fix/hf-ci-unused-os` | f6e5cd1 | N | ja | n/a |
| 13 | `/tmp/opencode/hf-prod-engine` | `feature/hf-production-engine` | ccdbfd2 | N | ja | n/a |
| 14 | `/tmp/opencode/hf01-hyperframes` | `audit/hf-01-hyperframes-security` | f5025c5 | N | ja | n/a |
| 15 | `/tmp/opencode/hf04-json-schemas` | `feature/hf-04-json-schemas-20261216` | e8ac4f8 | N | ja | n/a |
| 16 | `/tmp/opencode/p0-ai-fix` | `fix/p0-ai-status-final-acceptance` | 6601a2a | N | ja | n/a |
| 17 | `/tmp/opencode/p03-audit` | (detached) | 6601a2a | N | ja | n/a |
| 18 | `/tmp/opencode/p03-stop-frontend` | `fix/p03-stop-frontend-consistency` | f6d67c9 | N | ja | n/a |
| 19 | `/tmp/opencode/pkg01-affiliate-dedupe` | `integration/package-01-affiliate-dedupe` | e60a0ce | N | ja | n/a |
| 20 | `/tmp/opencode/pkg01-auth-session-timeout` | `integration/package-01-auth-session-timeout` | 206b10b | N | ja | n/a |
| 21 | `/tmp/opencode/pkg01-clipping-contract` | `integration/package-01-clipping-contract` | f908e4a | N | ja | n/a |
| 22 | `/tmp/opencode/pkg01-db-recovery` | `integration/package-01-db-recovery` | 20ffb0a | N | ja | n/a |
| 23 | `/tmp/opencode/pkg01-db-recovery-v2` | `integration/package-01-db-recovery-v2` | cdc96f7 | N | ja | n/a |
| 24 | `/tmp/opencode/pkg01-job-engine-safety` | `integration/package-01-job-engine-safety` | 8df3894 | N | ja | n/a |
| 25 | `/tmp/opencode/pkg01-o9-attribution` | `integration/package-01-o9-attribution` | f777604 | N | ja | n/a |
| 26 | `/tmp/opencode/pkg01-o9-hardening` | `integration/package-01-o9-hardening` | ddaf1ce | N | ja | n/a |
| 27 | `/tmp/opencode/pkg01-o9-reconcile` | `integration/package-01-o9-reconciliation` | 4759dbd | N | ja | n/a |
| 28 | `/tmp/opencode/pkg01-rights-integrity-hardening` | `integration/package-01-rights-integrity-hardening` | c3353c3 | N | ja | n/a |
| 29 | `/tmp/opencode/pkg01-rights-manifest` | `integration/package-01-rights-manifest` | 5c1b15d | N | ja | n/a |
| 30 | `/tmp/opencode/pkg01-security-media` | `integration/package-01-security-media` | f030abe | N | ja | n/a |
| 31 | `/tmp/opencode/pkg01-stop-fix-v2` | `integration/package-01-stop-fix-v2` | 3eee040 | N | ja | n/a |
| 32 | `/tmp/opencode/pkg01-workspace-isolation` | `integration/package-01-workspace-isolation` | 56461a8 | N | ja | n/a |
| 33 | `/tmp/opencode/pkg01-workspace-isolation-tests` | `integration/package-01-workspace-isolation-tests` | 7b6a329 | N | ja | n/a |
| 34 | `/tmp/opencode/pkg02-auditevent-rls` | `integration/package-02-auditevent-rls` | ce3b350 | N | ja | n/a |
| 35 | `/tmp/opencode/pkg02-remotion-contract` | `integration/package-02-remotion-contract` | 913aee9 | N | ja | n/a |
| 36 | `/tmp/opencode/pkg02-rls-affiliate` | `integration/package-02-rls-affiliate` | 18577ad | N | ja | n/a |
| 37 | `/tmp/opencode/pkg02-upgrade-fixture` | `integration/package-02-historical-upgrade-fixture` | 5975db8 | N | ja | n/a |
| 38 | `/tmp/opencode/roadmap-a-z` | `docs/a-z-reconstruction` | 7d48eaa | N | ja | n/a |
| 39 | `/tmp/opencode/ugc-final-resume-003` | `fix/free-models-consolidation-003` | f5025c5 | N | ja | n/a |
| 40 | `/tmp/opencode/ugc-integration-20261212` | `integration/full-system-20261212` | 9a8ba39 | N | ja | n/a |
| 41 | `/tmp/opencode/ugc-os-integration-master` | `integration/master-a-t-reconciliation` | d6251d0 | N | ja | n/a |
| 42 | `/tmp/opencode/ugc-remediation-wt-20261210T000703Z` | `integration/remediation-main-20261210T000703Z` | d6251d0 | N | ja | n/a |
| 43 | `/tmp/opencode/ugc-remediation-wt-20261210T000703Z-r2` | `integration/remediation-main-20261210T000703Z-r2` | d6251d0 | N | ja | n/a |
| 44 | `/tmp/opencode/ugc-second-production` | `feature/second-production-quality` | f7bc064 | N | ja | n/a |
| 45 | `/tmp/ugc-main-fe` | `feat/frontend-design-main-integration` | b4fd534 | N | ja | n/a |
| 46 | `/tmp/ugc-os-snap` | `backup/ugc-os-full-local-snapshot-20261209-153608` | 5e8f8a4 | N | ja | n/a |

Anmerkungen:
- HEAD bei fehlenden Pfaden stammt aus der Porcelain-Registrierung
  (`git worktree list --porcelain`), nicht aus einem Checkout — er belegt
  nur den registrierten Stand, keinen Dateibaum.
- Die beiden detached-existierenden Worktrees sind sauber (0):
  `…-acceptance` @ `eac916d` (gleicher Tip wie
  `integration/owner-cockpit-integration`, per `--contains` als Ancestor
  u. a. dieses Branches geführt), `…-acceptance2` @ `9a83247`
  (`git branch -a --contains 9a83247` → nur
  `remotes/origin/integration/p0-visual-finalization`).
- Unter den 9 existierenden Worktrees sind 5 sauber (0), 4 dirty
  (299 Haupt, 183 Orchestrator, 9 HF-Budget, 6 HF02-b395 staged — s. §4).

---

## 4. Dirty-Schutz (Haupt + kanonischer Kandidat + übrige existierende)

Methode: `git -C <pfad> status --porcelain`, Auswertung der XY-Codes
(Skript-Loop, Exit 0; s. Evidence E10). „Staged-ish“ = X-Spalte ≠ Leer/`?`;
„unstaged“ = Y-Spalte ≠ Leer/`?`. Zählung **vor** Schreiben dieser Datei.

### 4.1 Haupt-Worktree `/home/kaishinglo/ugc-affiliate-creator-clipping-os`
Branch `feature/dashboard-pixel-perfect-reference` @ `5e8f8a4` — **299 gesamt**

- `??` untracked: **247**; ` M` modified-unstaged: **52**; staged: **0**.
  XY-Verteilung exakt: `{' M': 52, '??': 247}` (awk-Verifikation E02: 247 `??`, 52 `M`).
- Top-Verzeichnisse (1. Pfadkomponente): `.opencode` 59, `tests` 54,
  `docs` 35, `scripts` 24, `src` 24, `skills` 23, `.mece` 17, `prisma` 9,
  `public` 8, danach Einzelfdateien (`.gitignore`, `AGENTS.md`,
  `CI_REPRODUCIBILITY_REPORT.md`, …).
- Top-2-Ebenen (Auswahl): `.opencode/agents` 49, `docs/testing` 18,
  `docs/completion` 12, `.opencode/commands` 10, `prisma/migrations` 8,
  `src/video` 4, `tests/e2e` 3.
- Schutzrelevante Einzelbefunde (Pfadstatus, nicht löschen/verschieben):
  ` M .mece/SYNTHESIS.md`; `?? UGC_OS_MASTER_EXECUTION_STATE.json`,
  `?? audit/v401/`, `?? audit/integration-execution/` — d. h. genau die in
  §1 zitierten kanonischen Anspruchs-Dokumente liegen **nur** als
  untracked Dateien in diesem dirty-299-Baum.

### 4.2 Kanonischer Kandidat (physisch existent)
`/home/kaishinglo/ugc-worktrees/orchestrator-v32-20261216T2105Z`
Branch `integration/orchestrator-v32-20261216T2105Z` @ `905235e` — **183 gesamt**

- `??` untracked: **149**; ` M` modified-unstaged: **34**; staged: **0**.
  XY: `{' M': 34, '??': 149}` (awk-Verifikation E02).
- Top-Verzeichnisse: `tests` 59, `.opencode` 49, `scripts` 26, `src` 18,
  `prisma` 10, `public` 7, `docs` 4, danach Einzelfdateien
  (`.gitignore`, `.mece-control`, `.mece`, `package.json`, `.github`, …).
- Top-2-Ebenen (Auswahl): `.opencode/agents` 49, `prisma/migrations` 9,
  `tests/e2e` 2, `src/video` 2.
- Widerspruch zu älteren Snapshots: `.mece/SYNTHESIS.md` nennt für diesen
  Worktree „dirty=71“ bzw. „51 Eintraege“ — aktuell gemessen 183.
  Der Zähler ist seitdem erheblich gewachsen (oder Zählbasis damals
  anders) — für die Synthese nur der aktuelle Messwert (183) verwenden.

### 4.3 Übrige existierende Worktrees (Schutzinstanzen)

| Pfad (kurz) | HEAD/Branch | gesamt | untracked | modified | staged |
|---|---|---|---|---|---|
| `…-os-hf-budget` | a501c52 | 9 | 6 | 3 (` M`) | 0 |
| `…-os-hf02-b3954136` | b395413 | 6 | 0 | 6 (`M `) | **6** (einziger staged-Fall unter allen existierenden) |
| `hf03-hyperframes` | 13c3f1b | 0 | 0 | 0 | 0 |
| `…-os-hf02` | 2ded581 | 0 | 0 | 0 | 0 |
| `…-os-hf02-a501` | 70aa819 | 0 | 0 | 0 | 0 |
| `ugc-owner-cockpit-acceptance` | eac916d detached | 0 | 0 | 0 | 0 |
| `ugc-owner-cockpit-acceptance2` | 9a83247 detached | 0 | 0 | 0 | 0 |

Details HF-Budget (9): `src` 4, `prisma` 2, `docs` 1, `node_modules` 1,
`tests` 1 — deckt sich mit INT01-FREEZE-Inventar (schema.prisma,
jobs.ts, hyperframes-render.ts modifiziert; Budget-Reservations-Dateien,
Migration, `src/generated`, `node_modules` untracked).
HF02-b395 (6, alle staged `M `): 3× `src/` (resource-governance, runtime,
sandbox) + 3× `tests/` — Index-Stand, der bei jedem Checkout/Reset im
falschen Worktree verloren ginge; besonders schützenswert.

### 4.4 `integration/ugc-canonical` selbst
Kein Checkout ⇒ **kein Dirty-Stand existiert**. Wer „den canonical
Worktree mit 183 dirty“ zitiert, meint faktisch den Orchestrator-Checkout
(gleicher Commit, anderer Branch-Name, eigener dirty Baum). Vermischung
der beiden Identitäten (Ref vs. Checkout) ist die zentrale
Verwechslungsgefahr für die Synthese.

---

## 5. Herkunfts-Labels für die Synthese (Definitionen)

Diese drei Labels sind **für jede** in der Synthese zitierte Arbeit
verpflichtend zu vergeben; sie sind disjunkt nach dem Ort, an dem die
Arbeit *ausschließlich* vorliegt. Nachweis jeweils per Befehl in §7.

### L1 — `committed-on-branch`
Die Arbeit ist als Commit(s) in einem lokalen Branch-Ref enthalten:
nachgewiesen über Tip-Hash (`git rev-parse`), Ancestor-Status
(`merge-base --is-ancestor` Exit 0) und/oder Unique-Counts
(`rev-list --count KANON..branch` / `branch..KANON`).
Sie überlebt das Löschen beliebiger Worktrees, solange der Ref bleibt.
*Wichtig:* `committed-on-branch` sagt **nichts** über Push-Status aus —
Upstream/`[gone]`/ahead-behind sind separat zu zitieren (s. §2-Spalte 3).
Beispiele: KANON `905235e` selbst (32 Commits über `origin/main`);
`ccdbfd2` (`feature/hf-production-engine`, in KANON enthalten, nicht in
`origin/main`); die 27 Unique-Branches in §2.1 sind je einzeln L1 mit
`onlyBranch>0` — ihre Commits sind **nicht** durch KANON abgedeckt.

### L2 — `untracked-dirty-only`
Die Arbeit liegt nur als Porcelain-Eintrag (`??` untracked oder ` M`/`M `
modifiziert/gestaged) in einem **existierenden** Worktree und ist in
keinem Branch-Tip-Baum enthalten. Sie geht bei Worktree-Löschung,
`clean`/`checkout`/`reset` im falschen Worktree unwiederbringlich
verloren und darf in der Synthese **niemals** als „vorhanden/committed“
gezählt werden. Beispiele (gemessen):
- Haupt-Worktree: 247 `??` + 52 ` M`, u. a. `UGC_OS_MASTER_EXECUTION_STATE.json`,
  `audit/v401/`, `audit/integration-execution/`, `.mece/*`-Zelldateien.
- Orchestrator-Worktree: 149 `??` + 34 ` M` (183) — inkl. u. a. `.opencode/agents` (49).
- HF-Budget: 6 `??` + 3 ` M`; HF02-b3954136: 6 gestaged (`M `) als
  Index-Unterfall von L2 (nur im Index dieses Worktrees).
Jede L2-Angabe der Synthese muss Worktree-Pfad + Zählzeitpunkt nennen.

### L3 — `prunable-ref-only`
Der Branch-Ref existiert lokal (L1 für seinen Tip), aber die
Worktree-Registrierung zeigt auf einen **fehlenden** Pfad
(`prunable gitdir file points to non-existent location`); ein etwaiger
dirty Overlay-Stand dieses Checkouts ist vom Pfad her nicht mehr
zählbar/prüfbar. Die Synthese darf für L3 nur den committeten Tip
(`committed-on-branch`) behaupten, **keinen** dirty-Stand.
Beispiele: `/tmp/opencode/full-recon-20261216` @ `905235e`
(INT01-Overlay `.vitest/`, `tests/probe-import.test.ts` heute nicht
mehr verifizierbar); alle 37prunable Einträge in §3; detached-prunable
`/tmp/opencode/p03-audit` @ `6601a2a` (gleicher Commit wie
`fix/p0-ai-status-final-acceptance`, dessen Ref existiert).
*Warnung:* „prunable“ ist ein Zustand der Registrierung, keine
Löscherlaubnis. Vor jeder Prune-/Löschaktion ist separat zu klären,
ob der Ref anderweitig gesichert ist (in diesem Audit nicht ausgeführt,
s. §6).

Anwendungsregel für die Synthese: Ein und dasselbe Arbeitspaket kann
gemischt vorliegen (z. B. committeter Tip + dirty Overlay) — dann sind
**beide** Labels mit ihren getrennten Nachweisen anzuführen
(so wie INT01-FREEZE es für `ccdbfd2`/`a501c52` vormacht). Ein Paket
nur unter L1 zu führen, weil ein gleichnamiger untracked Bericht
(`audit/v401/`, State-JSON) existiert, wäre falsch.

---

## 6. Widersprüche + nächste Schritte (ohne Ausführung)

### 6.1 Widersprüche (Anspruch vs. Messung)

1. **„Canonical Worktree“ ist dreideutig.** Ref `integration/ugc-canonical`
   (kein Checkout) = Commit `905235e` = Orchestrator-Checkout (183 dirty)
   = Full-Recon-Ref (Pfad fehlt, prunable). Kein gelesenes Doc entscheidet
   die Namensfrage; der String `integration/ugc-canonical` kommt in den
   durchsuchten Docs/State überhaupt nicht vor.
2. **State-JSON vs. Realität.** `UGC_OS_MASTER_EXECUTION_STATE.json`
   (meta) nennt Haupt-Branch/`5e8f8a4` (Stand 2026-12-09/13) und ist
   selbst untracked — es ist kein committeter Anker für „KANON“.
   Wer es als kanonische Quelle zitiert, zitiert einen L2-Bestand.
3. **`audit/v401/` beansprucht Orchestrator als primär, ist aber selbst
   L2.** IMPLEMENTATION-REPORT/V41-PACKET sind untracked im Haupt-Baum;
   ihre Aussagen (u. a. „dirty“ ohne Zahl, PARTIAL-Waves) sind nicht
   durch committete Historie gedeckt.
4. **Dirty-Zahlen der Vorgänger-Snapshots sind überholt.**
   Orchestrator: 51/71 (alt) vs. **183** (jetzt). Worktrees gesamt:
   44/36 prunable (alt, `.mece/SYNTHESIS.md` Z.75) vs. **46/37** (jetzt,
   9 existent). Haupt 299 bestätigt dagegen die Parent-Baseline.
5. **HF-Pauschalaussagen falsch in beide Richtungen.** `ccdbfd2`, `a501c52`,
   `2ded581`, `b395413` sind in KANON enthalten; `70aa819` (+1),
   `13c3f1b` (+1), `e8ac4f8` (+2) nicht. SYNTHESIS Z.65 („blob-identisch
   absorbiert“ widersprochen für e8ac4f8/70aa819) wird durch die
   Ancestor-Messung bestätigt — aber nur für diese zwei.
6. **27 Branches mit Unique-Commits vs. KANON** (s. §2.1), davon
   produktiv relevant u. a. `feat/frontend-design-main-integration` (6),
   `docs/a-z-reconstruction` (4), `feature/phase-l` (3), `feature/hf-04…` (2),
   je 1× `second-production-quality`, `hf-03`, `hf-02-a501`, `password-recovery`,
   `hf-ci-unused-os`, `package-01-{db-recovery,security-media,workspace-isolation}`.
   „Nicht neu bauen, was anderswo existiert“ ⇒ diese Commits sind vor
   Neuanlagen zu inventarisieren, nicht zu ignorieren.
7. **`main` (lokal) ist als Basis unbrauchbar** (453 behind `origin/main`,
   0 ahead) — bestätigt; ebenso `[gone]`-Upstreams (§2.1) machen
   Push-Status-Aussagen aus den Track-Spalten allein unzuverlässig.
8. **INT01-FREEZE-Overlay von full-recon nicht mehr prüfbar** (Pfad weg).
   Der Freeze gilt lt. seiner eigenen Bedingungen nur für committete
   Bäume; das damals inventarisierte Overlay ist heute L3.

### 6.2 Nächste Schritte (Vorschlag, NICHT ausgeführt)

1. **Synthese-Entscheid (Owner/Parent):** genau **einen** kanonischen
   Ref-Namen für `905235e` festlegen (Empfehlung zur Diskussion:
   `integration/ugc-canonical` als Ref, Orchestrator-Pfad als dessen
   alleiniger Checkout) und die beiden anderen Namen
   (`integration/orchestrator-v32…`, `integration/full-system-reconciliation…`)
   als Aliase markieren — bis dahin jede Aussage mit Ref **und** Pfad zitieren.
2. **Dirty-Snapshot sichern:** Haupt (299) und Orchestrator (183) sowie
   HF-Budget (9) und HF02-b3954136 (6 staged) per separatem, freigegebenem
   Schritt als Patch-/Dateilisten-Evidence einfrieren, **vor** jeglichem
   Prune/Checkout. Reihenfolge: HF02-b395 staged-Index zuerst (fragilster Bestand).
3. **Unique-Branches triagieren:** die 27 `onlyBranch>0`-Branches (§2.1)
   nach Prio (HF-Tipps `70aa819`/`13c3f1b`/`e8ac4f8`, Frontend `b4fd534`,
   Docs `7d48eaa`, `second-production` `f7bc064`, pkg01-Einzelcommits)
   einzeln als L1-Commit-Listen exportieren und erst dann über
   „schon vorhanden vs. neu bauen“ entscheiden. `backup/stash-*` (12 Refs,
   je 1–6 Unique) gebündelt prüfen — sie duplizieren die 12 Stashes.
4. **Prunable ≠ löschen:** für die 37 prunable Registrierungen je Ref
   klären, ob der Tip anderweitig existiert (in KANON/origin/main/anderem
   Ref, s. §2-Spalten Y/Y) — erst dann ist eine spätere, separat
   freigegebene Prune-Aktion vertretbar. Detached-prunable `p03-audit`
   (`6601a2a`) hat seinen Commit noch als `fix/p0-ai-status-final-acceptance`.
5. **Docs-Anker herstellen:** die kanonische Entscheidung (Schritt 1)
   in einem **committeten** Dokument verankern; `audit/v401/` und
   State-JSON bleiben bis dahin als L2 gekennzeichnet und dürfen keine
   KANON-Aussagen tragen.
6. **Remote-Frische:** ein separater, freigegebener Fetch-Schritt muss
   klären, ob `origin/main`/`f5025c5` noch aktuell ist (in diesem Audit
   verboten ⇒ unbekannt). Bis dahin alle Remote-Angaben als
   „lokaler Ref-Stand, ohne Fetch“ führen.
7. **Zähler-Disziplin:** künftige Dirty-Angaben immer mit Pfad,
   Befehl und Zeitpunkt führen; die alten 71/51/44/36-Werte als
   überholt markieren, nicht weiterzitieren.

### 6.3 Blocker / Grenzen dieses Audits

- Kein Fetch (auftragsgemäß verboten) ⇒ Remote-Stand nur lokaler Ref-Stand.
- Kein Prune/Checkout ⇒ prunable Overlays (37) inhaltlich nicht prüfbar.
- Dirty-Zahlen sind Momentaufnahmen; parallele Agenten (andere MECE-Zellen
  schreiben zeitgleich in den Haupt-Baum) können sie zwischen Messung und
  Synthese verändert haben. Diese Zelldatei selbst ist +1 im Haupt-Baum danach.
- Keine inhaltliche Bewertung der 27 Unique-Branches (nur Ancestor-/Count-Evidence).

---

## 7. Evidence-Anhang (Befehl + Exit-Code je Befund)

Alle Befehle read-only. Exit-Codes wie ausgeführt protokolliert
(`echo EXIT:$?` unmittelbar danach).tmp-Pfade nur gelesen.

| ID | Befund | Befehl (sinngemäß verkürzt, idempotent wiederholbar) | Exit |
|---|---|---|---|
| E01 | Haupt-Worktree/Branch/HEAD/Dirty 299 | `git rev-parse --show-toplevel; git branch --show-current; git rev-parse --short HEAD; git status --porcelain \| wc -l` (jeweils `echo EXIT:$?`) | 0 / 0 / 0 / 0; HEAD `5e8f8a4`, Branch `feature/dashboard-pixel-perfect-reference`, 299 |
| E02 | XY-Verteilung Haupt + Orchestrator | `git status --porcelain \| awk '{print $1}' \| sort \| uniq -c` resp. `git -C /home/kaishinglo/ugc-worktrees/orchestrator-v32-20261216T2105Z status --porcelain \| awk …` | 0; Haupt `247 ?? / 52 M`, Orchestrator `149 ?? / 34 M` |
| E03 | Worktree-Liste (46, prunable-Zeilen) | `git worktree list --porcelain` | 0 (Vollausgabe in §3) |
| E04 | Branch-Liste mit Upstream/Track | `git branch -vv --all` | 0 (§2-Spalte 3, inkl. `[gone]`/`[behind 453]` etc.) |
| E05 | Ref-Hashes (for-each-ref) | `git for-each-ref --format='%(refname:short) %(objectname:short) %(upstream:short) %(upstream:track)' refs/heads/ refs/remotes/origin/` | 0 (78 lokal / 90 remote-Refs, s. E12) |
| E06 | KANON-Head + Ancestor-Richtung vs. origin/main | `git rev-parse --short integration/ugc-canonical` (905235e/0); `git merge-base --is-ancestor origin/main integration/ugc-canonical` (0); `… integration/ugc-canonical origin/main` (1); `git rev-list --count integration/ugc-canonical..origin/main` (0), umgekehrt (32); `git merge-base integration/ugc-canonical origin/main` → `f5025c5…` (0) | s. links |
| E07 | Branch-Tabelle §2 (alle 78: inKANON/inOrigin/Counts/WT) | Python-Loop über `refs/heads/` mit je `merge-base --is-ancestor`, `rev-list --count KANON..<b>`, `<b>..KANON`, Worktree-Map aus E03 + `os.path.isdir` | 0; Summary 51 Y-KANON / 43 Y-Origin / 27 onlyBranch>0 |
| E08 | Einzelverifikation HF/Frontend/Docs-Unique-Branches | Schleife über `feature/hf-02-…-a501c522, feature/hf-03-local-skills, feature/hf-04-…, feature/second-production-quality, docs/a-z-reconstruction, feat/frontend-design-main-integration, integration/package-01-workspace-isolation, integration/package-01-db-recovery` mit `log -1`, beiden `--is-ancestor`, beiden `rev-list --count` | 0 (Ancestor-Exits je 1/1 = nicht enthalten) |
| E09 | Worktree-Tabelle §3 (Existenz + Dirty-Count) | Python-Loop: Porcelain parsen, `os.path.isdir`, für Existierende `git -C <pfad> status --porcelain` zählen + `rev-parse --short HEAD` | 0; 46 total, 9 existent, 37 prunable |
| E10 | Dirty-Breakdown + Top-Verzeichnisse §4 | Python-Loop über Haupt, Orchestrator, HF-Budget, HF02-b395, HF03: `git -C <pfad> status --porcelain` → XY-Counter, staged/unstaged, Top1/Top2-Pfadkomponenten; `branch --show-current`, `rev-parse --short HEAD` | 0 (Werte §4.1–4.3) |
| E11 | Kanonischer Kandidat physisch | `ls -ld …/orchestrator-v32-20261216T2105Z /tmp/opencode/full-recon-20261216` → Exit **2** (full-recon fehlt, Orchestrator existiert); `git -C …/orchestrator… status --porcelain \| wc -l` → 183/0; `git -C … rev-parse --abbrev-ref HEAD` → `integration/orchestrator-v32-20261216T2105Z`/0; `git worktree list --porcelain \| grep ugc-canonical` → Exit **1** (kein Checkout für `integration/ugc-canonical`); `git branch --list integration/ugc-canonical -vv` → 905235e/0 | s. links |
| E12 | Zählungen Refs/Stash | `git for-each-ref refs/heads --format='%(refname)' \| wc -l` → 78/0; `refs/remotes/origin` → 90/0; `git worktree list \| wc -l` → 46/0; `git stash list` → 12 Einträge/0; `git symbolic-ref refs/remotes/origin/HEAD` → `refs/remotes/origin/main`/0 | 0 |
| E13 | State-JSON Meta + fehlende Kanon-Namen | `python3 -c json.load(UGC_OS_MASTER_EXECUTION_STATE.json)` → meta/summary/currentCheckpoint (s. §1.1); `grep -c ugc-canonical|905235|orchestrator-v32 UGC_OS_MASTER_EXECUTION_STATE.json` → je 0 Treffer, Exit **1** | s. links |
| E14 | Docs-Grep Kanon-Behauptungen | `grep -R -n -E 'integration/ugc-canonical\|905235\|orchestrator-v32\|full-recon' …` (Tool-Grep, 75 Treffer u. a. in untracked `audit/v401/`, `.mece/SYNTHESIS.md`); `grep -R -l 'integration/ugc-canonical' docs audit/v401 audit/integration-execution .mece` → leer/0 (head); `grep -R -n -E 'canonical\|…' docs/planning …` → nur unverwandte Treffer/0 | s. links |
| E15 | Herkunftsstatus der Anspruchs-Dateien | `git status --porcelain -- UGC_OS_MASTER_EXECUTION_STATE.json audit/v401 audit/integration-execution/. …` → `??` je Eintrag/0; `git ls-files UGC_OS_MASTER_EXECUTION_STATE.json audit/v401/IMPLEMENTATION-REPORT.md` → leer/0; `git ls-files --error-unmatch audit/v401/IMPLEMENTATION-REPORT.md` → Exit **1**; `git ls-files --error-unmatch .mece/SYNTHESIS.md` → Treffer/0 | s. links |
| E16 | Claim-Dateien gelesen | `read audit/v401/IMPLEMENTATION-REPORT.md` (Z.5), `read audit/v401/V41-EXECUTION-PACKET.md` (Z.4,8), `read audit/integration-execution/2026-12-16-1813/INT01-FREEZE.md` (Z.21) | erfolgreich (Inhalte §1.1) |
| E17 | `main` behind 453 + Log-Tips | `git rev-list --count origin/main..main` (0/0), `main..origin/main` (453/0); `git log -1 --format='%h %ci %s'` für KANON (905235e 2026-12-16), `origin/main` (f5025c5 2026-12-15), Haupt-Branch (5e8f8a4 2026-12-09) | 0 |
| E18 | Detached-Worktrees + Duplikat-HEADS | `git branch -a --contains 9a83247` → nur `origin/integration/p0-visual-finalization`/0; `git branch --contains eac916d` → u. a. `integration/owner-cockpit-integration`/0; Python-Gruppierung `for-each-ref refs/heads` nach Kurz-Hash → Duplikat-Gruppen §2.1/0; `git remote -v` (ohne Credentials) + `symbolic-ref origin/HEAD` | 0 |
| E19 | Existierende Worktrees einzeln (Branch/HEAD/Dirty) | Schleife `git -C <pfad> rev-parse --abbrev-ref HEAD / --short HEAD / status --porcelain \| wc -l` über Haupt, Orchestrator, hf02, hf02-a501, acceptance, acceptance2 | 0 (299/183/0/0/0/0) |
| E20 | Vorzustand Zelldatei + `.mece`-Verzeichnis | `ls -ld .mece` → existiert/0; `ls -l .mece/tool-audit-cell-A-git-worktrees.md` (vor Schreiben) → Exit **2** (nicht existent) | s. links |

Hinweis zu E07/E09/E10: Die Python-Loops wurden als `python3 - << 'PY' …`
im Shell-Tool ausgeführt und schrieben **keine** Dateien (nur stdout).
Ihre Gesamt-Exit-Codes waren jeweils 0. Die Tabellen §2–§4 sind die
direkte, unveränderte Wiedergabe dieser Ausgaben (Pfadspalten in §2 aus
Platzgründen auf den jeweils einmaligen Pfad verkürzt, wo er im
Script-Output vollständig stand).

---

## 8. Ergebnis-Kopf (für Parent/Synthese)

- Task-ID: `TOOL-AUDIT-A`
- Agent: MECE-Zelle A (repo-hygiene, READ-ONLY)
- Status: **PASS** (Audit vollständig; Grenzen §6.3)
- Geschriebene Datei (einzige): `.mece/tool-audit-cell-A-git-worktrees.md`
- Wichtigste Befunde: (1) `905235e` auf 3 Ref-Namen, nur Orchestrator-Checkout existiert (183 dirty), `integration/ugc-canonical` ohne Checkout, full-recon prunable; (2) KANON = origin/main +32, nicht enthalten in origin/main; (3) 78 lokale Branches, 51 in KANON, 27 mit Unique-Commits; (4) 46 Worktrees, 9 existent, 37 prunable; (5) Haupt 299 dirty (247??/52M), Orchestrator 183 (149??/34M), einziger staged-Bestand HF02-b395 (6 `M `); (6) Anspruchs-Docs (State, audit/v401) selbst untracked-dirty-only.
- Blocker für *Folgeschritte* (nicht für dieses Audit): kanonische Namensentscheidung ausstehend; Remote-Frische ohne Fetch unbekannt; prunable Overlays ungeprüft.
