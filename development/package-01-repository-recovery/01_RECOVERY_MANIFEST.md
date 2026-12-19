# 01 Recovery Manifest — Package 01 / Etappe 01.1

- Datum (UTC): 2026-12-14T03:24:55.678763Z
- Branch: `feature/dashboard-pixel-perfect-reference`
- HEAD: `5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f`
- origin/main (ls-remote): `9a8ba39138cd53b878672a7dbe22bbf956b49b46`
- Status: WIP recovery snapshot erstellt (read-only, keine WIP-Änderung).

## Bestand
- Git status --porcelain Einträge: **294** (51 modified tracked, 243 untracked directory/file entries)
- Tatsächliche untracked Dateien (ls-files --others): **2568** (Verzeichnis-Kollaps in porcelain beachten)
- Staged: **0**
- Unstaged tracked: **51**
- Worktrees: **13**
- Stashes: **12**

## Recovery-Archiv (lokal, nicht im Repo)
- Pfad: `/tmp/opencode/ugc-os-recovery-pkg01-20261214/wip-files-snapshot.tar.gz`
- SHA256: `f5587f4e0758b71ef0f497142cf6639e5129e3b4f786a9717c72e97084036410`
- Größe: 106088966 bytes
- Enthaltene Dateien: 2389 + 11 Metadaten-Dateien
- Übersprungen: 230 (sensible/generated/große/kein-Datei)
- SHA256-Verifikation: PASS (`sha256sum -c`)
- Tar lesbar: PASS (`tar -tzf`)
- Rechte: chmod 700 dir / 600 Dateien

## Ausschlüsse (bewusst)
- `.env`, `.env.*` (Secrets) — nicht im Archiv; lokal vorhanden aber gitignored/untracked.
- `node_modules/`, `dist/`, `.git/`
- `graphify-out/` (generiertes Analyse-Artefakt, groß)
- `my-video/out/`, `my-video/node_modules/` (generiert/deps)
- `*.zip`, `*.tar.gz`, Medien-Binaries (*.mp4/webm/mov/wav/mp3)
- `development/package-01-repository-recovery/*` (Checkpoint wird separat im Repo geführt)
- Dateien >20MB

## Worktrees
```
worktree /home/kaishinglo/ugc-affiliate-creator-clipping-os
HEAD 5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f
branch refs/heads/feature/dashboard-pixel-perfect-reference

worktree /home/kaishinglo/ugc-owner-cockpit-acceptance
HEAD eac916d69be785668dee29847bec05262c830c3c
detached

worktree /home/kaishinglo/ugc-owner-cockpit-acceptance2
HEAD 9a8324725def8ea20376f44084f4965a3f3edacf
detached

worktree /tmp/opencode/p0-ai-fix
HEAD 6601a2a28dd43e9b3b6feff97b82e2e8d2f4bb64
branch refs/heads/fix/p0-ai-status-final-acceptance
prunable gitdir file points to non-existent location

worktree /tmp/opencode/p03-audit
HEAD 6601a2a28dd43e9b3b6feff97b82e2e8d2f4bb64
detached
prunable gitdir file points to non-existent location

worktree /tmp/opencode/p03-stop-frontend
HEAD f6d67c994867ea174897f6cd2bb8c3cf6afeade9
branch refs/heads/fix/p03-stop-frontend-consistency
prunable gitdir file points to non-existent location

worktree /tmp/opencode/ugc-integration-20261212
HEAD 9a8ba39138cd53b878672a7dbe22bbf956b49b46
branch refs/heads/integration/full-system-20261212

worktree /tmp/opencode/ugc-os-integration-master
HEAD d6251d0e9371b742ac8a648a0b281099191b8cd1
branch refs/heads/integration/master-a-t-reconciliation
prunable gitdir file points to non-existent location

worktree /tmp/opencode/ugc-remediation-wt-20261210T000703Z
HEAD d6251d0e9371b742ac8a648a0b281099191b8cd1
branch refs/heads/integration/remediation-main-20261210T000703Z
prunable gitdir file points to non-existent location

worktree /tmp/opencode/ugc-remediation-wt-20261210T000703Z-r2
HEAD d6251d0e9371b742ac8a648a0b281099191b8cd1
branch refs/heads/integration/remediation-main-20261210T000703Z-r2
prunable gitdir file points to non-existent location

worktree /tmp/opencode/ugc-second-production
HEAD f7bc0643318b60d037c38a52ae0d8612468d776e
branch refs/heads/feature/second-production-quality

worktree /tmp/ugc-main-fe
HEAD b4fd534f54357fa7b49cc41b61a3a6a7afa9121b
branch refs/heads/feat/frontend-design-main-integration
prunable gitdir file points to non-existent location

worktree /tmp/ugc-os-snap
HEAD 5e8f8a40f8762f2e4160d148aabaa8f57f7bca0f
branch refs/heads/backup/ugc-os-full-local-snapshot-20261209-153608
prunable gitdir file points to non-existent location
```

## Stashes
- stash@{0}: On feature/dashboard-pixel-perfect-reference: dashboard-pixel-css-html-unrelated
- stash@{1}: On feature/dashboard-pixel-perfect-reference: phase-l-wip+local-p03-frontend
- stash@{2}: On (no branch): pre-existing
- stash@{3}: On fix/p0-stop-kill-switch: pre-existing
- stash@{4}: On fix/p0-stop-kill-switch: STOP implementation only
- stash@{5}: WIP on feature/password-recovery: eac916d fix(P0): keep governance and MECE navigation visible by default
- stash@{6}: On integration/owner-cockpit-integration: P0-final-acceptance-save-1796771882
- stash@{7}: On integration/owner-cockpit-integration: P0-acceptance-sync-before-merge-1796771239
- stash@{8}: On integration/owner-cockpit-integration: Pre-sync owner-cockpit audit
- stash@{9}: On integration/owner-cockpit-integration: Owner Cockpit integrity save pre-fetch
- stash@{10}: On feature/phase-l: Owner Cockpit integration save
- stash@{11}: On feature/phase-j-autonomous-runtime: phase-j-stale-archive-before-local-sync

## Lokale Branches (Auszug)
```
backup/local-phase-f-2026-11-26                                     061c391 feat: complete Phase F API Integration Center
  backup/local-phase-f3-2-before-merge                                17c2cd9 docs: finalize Phase F.3.1 final status
  backup/local-phase-f4-integration                                   64088ad docs: finalize Phase F.3.2 final green CI and ready-to-merge status
  backup/pre-phase-g-continuation                                     f3d8820 feat: Phase G.7 frontend Phase G Studio wiring
  backup/pre-remediation-20261210T000703Z                             5e8f8a4 Merge pull request #126 from kaishinglo-create/fix/p0-stop-kill-switch
  backup/stash-0-2026-12-09-On_feature_dashboard-pixel-perfect-refer  5f37929 On feature/dashboard-pixel-perfect-reference: dashboard-pixel-css-html-unrelated
  backup/stash-1-2026-12-09-On_feature_dashboard-pixel-perfect-refer  457e49d On feature/dashboard-pixel-perfect-reference: phase-l-wip+local-p03-frontend
  backup/stash-10-2026-12-09-On_feature_phase-l__Owner_Cockpit_integr 59a67b6 On feature/phase-l: Owner Cockpit integration save
  backup/stash-11-2026-12-09-On_feature_phase-j-autonomous-runtime__p 899290e On feature/phase-j-autonomous-runtime: phase-j-stale-archive-before-local-sync
  backup/stash-2-2026-12-09-On_no_branch__pre-existing                803541b On (no branch): pre-existing
  backup/stash-3-2026-12-09-On_fix_p0-stop-kill-switch__pre-existing  d5078bd On fix/p0-stop-kill-switch: pre-existing
  backup/stash-4-2026-12-09-On_fix_p0-stop-kill-switch__STOP_impleme  d2626fd On fix/p0-stop-kill-switch: STOP implementation only
  backup/stash-5-2026-12-09-WIP_on_feature_password-recovery__eac916  0548094 WIP on feature/password-recovery: eac916d fix(P0): keep governance and MECE navigation visible by default
  backup/stash-6-2026-12-09-On_integration_owner-cockpit-integration  3c0f7c5 On integration/owner-cockpit-integration: P0-final-acceptance-save-1796771882
  backup/stash-7-2026-12-09-On_integration_owner-cockpit-integration  478b1dc On integration/owner-cockpit-integration: P0-acceptance-sync-before-merge-1796771239
  backup/stash-8-2026-12-09-On_integration_owner-cockpit-integration  43ea761 On integration/owner-cockpit-integration: Pre-sync owner-cockpit audit
  backup/stash-9-2026-12-09-On_integration_owner-cockpit-integration  0317d4d On integration/owner-cockpit-integration: Owner Cockpit integrity save pre-fetch
  backup/ugc-os-full-local-snapshot-2026-12-09                        fd0acca backup: full local UGC OS snapshot (sanitized)
+ backup/ugc-os-full-local-snapshot-20261209-153608                   5e8f8a4 (/tmp/ugc-os-snap) [origin/backup/ugc-os-full-local-snapshot-20261209-153608: gone] Merge pull request #126 from kaishinglo-create/fix/p0-stop-kill-switch
  backup/ugc-os-full-local-snapshot-20261209-153747                   cd91410 backup: full local UGC OS snapshot (sanitized, dashboard/master-controller/pass-b-final)
  backup/wip-phase-l-local-commit-2026-12-09                          045b7da feat: transform UGC OS frontend to Owner Cockpit
  docs/phase-k-github-integration-status-2026-11-30                   c20e3d3 docs(k): set GITHUB_INTEGRATED after verified Phase K merge
+ feat/frontend-design-main-integration                               b4fd534 (/tmp/ugc-main-fe) [origin/feat/frontend-design-main-integration: behind 19] fix(frontend): keep control link and stabilize test harness contract
* feature/dashboard-pixel-perfect-reference                           5e8f8a4 Merge pull request #126 from kaishinglo-create/fix/p0-stop-kill-switch
  feature/password-recovery                                           56505a1 [origin/feature/password-recovery: behind 5] feat: add password recovery feature with token-based reset flow
  feature/phase-g-completion-2026-11-27                               e156e5d [origin/feature/phase-g-completion-2026-11-27] docs: record Phase G PR #32 and green CI
  feature/phase-g-live-discovery-clipping                             f3d8820 [origin/feature/phase-g-live-discovery-clipping: gone] feat: Phase G.7 frontend Phase G Studio wiring
  feature/phase-h-live-publishing-2026-11-27                          b1ef978 docs(phase-h): add GitHub integration report with CI evidence
  feature/phase-i-self-healing-self-improving                         ed0e666 docs(phase-i): add GitHub integration report with CI evidence
  feature/phase-j-autonomous-runtime                                  ebc621d Merge pull request #34 from kaishinglo-create/feature/phase-i-self-healing-self-improving
  feature/phase-l                                                     045b7da [origin/feature/phase-l: ahead 1] feat: transform UGC OS frontend to Owner Cockpit
  feature/phase-l-completion                                          5e8f8a4 [origin/main: behind 71] Merge pull request #126 from kaishinglo-create/fix/p0-stop-kill-switch
+ feature/second-production-quality                                   f7bc064 (/tmp/opencode/ugc-second-production) [origin/feature/second-production-quality] feat(second-production): professional portrait quality upgrade and full-HD pipeline
+ fix/p0-ai-status-final-acceptance                                   6601a2a (/tmp/opencode/p0-ai-fix) [origin/fix/p0-ai-status-final-acceptance: gone] fix(ai): fail closed on invalid AI status config
  fix/p0-stop-kill-switch                                             b769d82 [origin/fix/p0-stop-kill-switch] test(P0): exercise current STOP controller and workspace isolation
+ fix/p03-stop-frontend-consistency                                   f6d67c9 (/tmp/opencode/p03-stop-frontend) [origin/fix/p03-stop-frontend-consistency] fix(dashboard): enforce workspace-scoped fail-closed STOP state
+ integration/full-system-20261212                                    9a8ba39 (/tmp/opencode/ugc-integration-20261212) [origin/main] Merge pull request #139 from kaishinglo-create/test/media-quota-concurrency
+ integration/master-a-t-reconciliation                               d6251d0 (/tmp/opencode/ugc-os-integration-master) [origin/main: behind 4] Merge pull request #138 from kaishinglo-create/feature/media-atomic-reservations
  integration/owner-cockpit-integration                               eac916d fix(P0): keep governance and MECE navigation visible by default
  integration/phase-k-c1-c9-2026-11-30                                82955e6 docs(k): record local integration acceptance and final gate evidence
+ integration/remediation-main-20261210T000703Z                       d6251d0 (/tmp/opencode/ugc-remediation-wt-20261210T000703Z) [origin/main: behind 4] Merge pull request #138 from kaishinglo-create/feature/media-atomic-reservations
+ integration/remediation-main-20261210T000703Z-r2                    d6251d0 (/tmp/opencode/ugc-remediation-wt-20261210T000703Z-r2) [origin/main: behind 4] Merge pull request #138 from kaishinglo-create/feature/media-atomic-reservations
  main                                                                20866bc [origin/main: behind 345] Merge pull request #104 from kaishinglo-create/docs/phase-k-github-integration-status-2026-11-30
  sync/remote-into-local                                              64088ad [origin/sync/remote-into-local] docs: finalize Phase F.3.2 final green CI and ready-to-merge status
```

## Remotes
- `origin	https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os.git (fetch)`
- `origin	https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os.git (push)`

## Reflog (Top 20)
```
5e8f8a4 HEAD@{2026-12-09 11:19:58 +0100}: checkout: moving from feature/phase-l-completion to feature/dashboard-pixel-perfect-reference
5e8f8a4 HEAD@{2026-12-09 08:20:48 +0100}: checkout: moving from fix/p0-stop-kill-switch to feature/phase-l-completion
b769d82 HEAD@{2026-12-09 07:29:08 +0100}: reset: moving to origin/fix/p0-stop-kill-switch
5247af7 HEAD@{2026-12-09 07:15:54 +0100}: reset: moving to origin/fix/p0-stop-kill-switch
5189210 HEAD@{2026-12-09 07:08:36 +0100}: rebase (abort): returning to refs/heads/fix/p0-stop-kill-switch
5247af7 HEAD@{2026-12-09 07:07:52 +0100}: pull origin fix/p0-stop-kill-switch --rebase (start): checkout 5247af7cdc83428a3a11e2eb5a703ce8a35238f4
5189210 HEAD@{2026-12-09 07:07:37 +0100}: commit: fix(P0): repair owner-cockpit test and add behavioral regression tests
50cc7b0 HEAD@{2026-12-09 06:50:48 +0100}: commit: fix(P0): replace array destructuring with object assignment in STOP handlers
9c074a2 HEAD@{2026-12-09 06:44:53 +0100}: commit: fix(P0): preserve complete STOP object snapshot and fix request handling
7a8dbb1 HEAD@{2026-12-09 06:38:35 +0100}: commit: fix(P0): enforce STOP RBAC and correct API request-response handling
6b16a3c HEAD@{2026-12-09 06:31:10 +0100}: merge origin/fix/p0-stop-kill-switch: Merge made by the 'ours' strategy.
a0fd804 HEAD@{2026-12-09 06:30:55 +0100}: rebase (abort): returning to refs/heads/fix/p0-stop-kill-switch
15ec4a0 HEAD@{2026-12-09 06:30:43 +0100}: pull origin fix/p0-stop-kill-switch --rebase (start): checkout 15ec4a04909e62e03d2207565ad48e1a0287aba3
a0fd804 HEAD@{2026-12-09 06:28:50 +0100}: commit: fix: restore handleLogin() and move STOP handlers to wireEvents() dispatcher
0f6316e HEAD@{2026-12-09 04:02:18 +0100}: commit: feat: add password recovery feature with token-based reset flow
4775ea4 HEAD@{2026-12-09 03:56:50 +0100}: checkout: moving from main to fix/p0-stop-kill-switch
20866bc HEAD@{2026-12-09 03:56:50 +0100}: reset: moving to HEAD
20866bc HEAD@{2026-12-09 03:54:59 +0100}: checkout: moving from fix/p0-stop-kill-switch to main
4775ea4 HEAD@{2026-12-09 03:48:42 +0100}: rebase (abort): returning to refs/heads/fix/p0-stop-kill-switch
4b36344 HEAD@{2026-12-09 03:48:34 +0100}: pull origin fix/p0-stop-kill-switch --rebase (start): checkout 4b363448fcef6845945aeb5f9f92b203ed7d2bc0
```

## Submodule
- no .gitmodules

## Wiederherstellungsweg
1. Archiv prüfen: `sha256sum -c /tmp/opencode/ugc-os-recovery-pkg01-20261214/archive.sha256`
2. Inhalt listen: `tar -tzf /tmp/opencode/ugc-os-recovery-pkg01-20261214/wip-files-snapshot.tar.gz`
3. Selektiv extrahieren: `tar -xzf ... -C /tmp/opencode/recovery-restore files/<pfad>`
4. Metadata prüfen: `metadata/git-status-short.txt`, `metadata/worktrees.txt`, `metadata/stashes.txt`, `metadata/reflog-50.txt`
5. Keine automatische Überschreibung des Live-Worktrees; Restore nur gezielt nach Diff-Prüfung.

## Grenzen / Risiken
- Archiv liegt in /tmp/opencode (lokal); bei System-Cleanup/Neustart kann /tmp geleert werden. Für dauerhafte Sicherung externen sicheren Speicher nutzen (Owner-Entscheidung).
- .env-Dateien wurden bewusst nicht kopiert (Secrets).
- Einige große/generierte untracked Artefakte wurden ausgeschlossen; sie sind im Live-Worktree weiterhin vorhanden (nicht gelöscht).
- Keine Git-Destruktiv-Aktion durchgeführt; Worktrees/Stashes unverändert.
