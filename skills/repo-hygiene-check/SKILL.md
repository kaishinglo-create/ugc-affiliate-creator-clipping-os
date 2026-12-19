---
name: repo-hygiene-check
description: Prüft Git/Worktree-Zustand, WIP, Secrets-Lecks und sichere Wiederherstellbarkeit vor Änderungen.
---

# repo-hygiene-check

## Wann
Vor größeren Änderungen, Reconciliations oder wenn der Worktree unklar ist.

## Schritte
1. `git status --short`, `git branch --show-current`, `git log -1 --oneline` ausführen.
2. Untracked/Modified listen; keine Annahmen über Eigentum treffen (User-WIP respektieren).
3. Auf offensichtlich gefährliche Muster prüfen (große Secrets-Dateien, `.env` mit echten Werten im Diff-Kontext nur informieren — nicht ausgeben).
4. Empfehlung: keine destruktiven Git-Befehle, keine Löschung von Stashes/Worktrees ohne explizite Freigabe.

## Output
Kurzbericht: Branch, HEAD, dirty/clean, Risiko-Hinweise, empfohlene nächste sichere Aktion.
