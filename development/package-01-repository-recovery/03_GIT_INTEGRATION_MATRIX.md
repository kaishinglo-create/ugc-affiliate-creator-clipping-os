# 03 Git Integration Matrix — Package 01 / Etappe 01.2 (read-only)

## Snapshot
- Local branch: `feature/dashboard-pixel-perfect-reference`
- Local HEAD: `5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f` (2026-12-09, merge PR #126)
- origin/main (ls-remote): `9a8ba39138cd53b878672a7dbe22bbf956b49b46` (merge PR #139)
- Merge-base(HEAD, origin/main): `5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f` (== HEAD)
- Ahead/Behind (HEAD...origin/main): **0 ahead / 71 behind**
- Bedeutung: lokaler Branch hat keine eigenen Commits gegenüber origin/main-Mergebase; origin/main enthält 71 Commits, die lokal nicht im Branch-Stand sind. Lokale WIP-Änderungen sind uncommitted auf altem Stand.

## Relevante offene PRs (gh pr list, read-only)
| PR | Status | Branch | Head SHA | Mergeable | Checks | Titel | Relevanz | Integrationshinweis |
|---:|---|---|---|---|---:|---|---|---|
| #140 | OPEN | docs/ugc-ai-audio-engine-roadmap-2026-12-12 | `ffdf4d9` | MERGEABLE | 2 | docs: UGC AI Audio Engine (music-cli) in Phase N einplanen | Docs/Roadmap | Kein Code-Konflikt erwartet; separat reviewen. |
| #141 | OPEN | docs/runtime-roadmap-reconciliation-2026-12-12 | `c013792` | MERGEABLE | 2 | docs: reconcile roadmap and runtime verification baseline | Docs/Controller-Evidence | Kann mit lokalen Roadmap-WIP kollidieren (MASTER_ROADMAP*, STATE docs). |
| #142 | OPEN | fix/n9-workspace-root-containment | `835d251` | MERGEABLE | 2 | fix(media): reject redirected workspace roots (N.9) | Security/Media (hoch) | **Vor Media-Integrationen prüfen/integrieren**; lokale WIP enthält src/media-*.ts Änderungen -> Overlap-Risiko hoch. |
| #143 | OPEN DRAFT | feature/second-production-quality | `f7bc064` | **CONFLICTING** | 0 | Draft: UGC OS second production - professional portrait quality upgrade | Remotion/Production Evidence | CONFLICTING/Draft; lokaler Worktree `/tmp/opencode/ugc-second-production` existiert. Nicht mergen/aktivieren; nur Evidenz/Overlap prüfen. |

## Kürzlich gemergte relevante PRs (Kontext)
#139,#138,#137,#136,#135,#134,#133,#131,#130,#129,#128,#127,#126,#125,#124 (alle MERGED). #126 ist lokaler HEAD.

## Lokale/Remote Branches (Auszug)
- Viele backup/* Branches lokal; remote Gegenstücke teilweise gone.
- `integration/master-a-t-reconciliation` Worktree auf altem `d6251d0` (behind main 4 laut branch -vv snapshot).
- `integration/full-system-20261212` Worktree auf `9a8ba39` (= origin/main).
- `feature/second-production-quality` Worktree bei `/tmp/opencode/ugc-second-production` auf `f7bc064` (= PR #143 head).

## Overlap-Risiko (vorläufig)
| WIP-Gruppe | Risiko | Begründung |
|---|---|---|
| `src/media-*.ts`, `tests/media-*` | HOCH | PR #142/#138/#137 berühren Media/Security/Quota. |
| `MASTER_ROADMAP*`, `docs/*` | HOCH | PR #140/#141/docs changes. |
| `my-video/*`, `src/remotion-*` | MITTEL | PR #143 draft overlap. |
| `public/*`, `src/index.ts` | HOCH | viele lokale UI/API-WIP auf altem Base-Stand. |
| `.opencode/*`, `scripts/master-execution-controller*` | MITTEL | Controller/Agent tooling WIP, origin/main evtl. anders. |

## Fehlende Informationen / Grenzen
- CI/Actions/Branch-Protection/Required checks: NICHT verifiziert per gh API in diesem Schritt (nur PR-Liste abgefragt). Nächster read-only Schritt: `gh pr checks`/`gh api` für #140-#143 und branch protection.
- Keine `git fetch`/`git pull` ausgeführt (keine Integration). Ahead/behind basiert auf lokal bekanntem origin/main Ref (`9a8ba39...` aus ls-remote aktuell zum Zeitpunkt des Snapshots).
- Exakte Commit-Listen remote-only bis merge-base nur teilweise eingesehen (Top 20 angezeigt).

## Sichere nächste Arbeiten trotz Lücke
- WIP-Einzelbewertung (Etappe 01.3) lokal read-only.
- Migration-Originalsuche lokal read-only (Etappe 01.5).
- Build-Repro-Untersuchung lokal (Etappe 01.6) in isoliertem Worktree/Branch später.
