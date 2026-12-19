# TOOL-AUDIT-C — Installierte Runtime (MECE-Zelle C)

- **Task-ID:** TOOL-AUDIT-C
- **Matrix-Spalte:** Installierte Runtime
- **Modus:** READ-ONLY Inventur auf dem Chromebook (Linux-penguin). Keine Installs, keine Service-Starts, keine Downloads, keine Provider-Netzcalls, keine DB-Connects, kein App-Boot, keine Tests, keine Secrets/Env-Werte.
- **Erlaubt/genutzt:** `command -v`, `<tool> --version/-version`, `python3 --version` + Import-Checks ohne Seiteneffekte, `ls`/`ls -l` bekannter Pfade, `package.json` installierter Module lesen, `uname -a`, `free -m`, `df -h`, `nproc`, `ls ~/.cache/ms-playwright`.
- **Datum (Umgebung):** Fri Dec 18 2026
- **Kategorien:** `INSTALLED_VERIFIED` = Binary gefunden + Version-Exit 0 (bzw. `package.json` physisch gelesen) · `PRESENT_UNVERIFIED` = vorhanden, Ausführung/Version per Scope nicht geprüft · `NOT_FOUND` = `command -v` Exit ≠ 0 · `UNKNOWN_BLOCKED` = per Scope nicht prüfbar.

## PATH (verbatim, ohne Secrets)

```
/home/kaishinglo/.local/bin:/home/kaishinglo/.local/node/bin:/home/kaishinglo/.opencode/bin:/usr/local/bin:/usr/bin:/bin:/usr/local/games:/usr/games
```

## System

| TOOL | gefunden? | Pfad | Version verbatim / Wert | Exit-Code | Kategorie | Anmerkung |
|---|---|---|---|---|---|---|
| `uname -a` | ja | — | `Linux penguin 6.6.147-09648-g97ef00d8a343 #1 SMP PREEMPT_DYNAMIC Wed, 16 Sep 2026 19:33:09 -0700 x86_64 GNU/Linux` | 0 | INSTALLED_VERIFIED | x86_64, kein Termux-Host in dieser Shell |
| `nproc` | ja | — | `2` | 0 | INSTALLED_VERIFIED | 2 Kerne sichtbar |
| `free -m` | ja | — | `Mem: total 6581 used 5288 free 212 buff/cache 1428 available 1293` · `Swap: 0 0 0` | 0 | INSTALLED_VERIFIED | Momentaufnahme: ~1,3 GB available, kein Swap |
| `df -h` (`/`) | ja | `/dev/vdb` | `34G Size, 23G Used, 12G Avail, 67% Use%` mounted on `/` | 0 | INSTALLED_VERIFIED | Größtes relevantes Filesystem; übrige tmpfs/9p-Mounts im Roh-Output |

## Tools / Binaries

| TOOL | gefunden? | Pfad | Version verbatim (1. Zeile, soweit gekürzt vermerkt) | Exit-Code | Kategorie | Anmerkung |
|---|---|---|---|---|---|---|
| node | ja | `/home/kaishinglo/.local/node/bin/node` | `v22.23.5` | command-v 0, `--version` 0 | INSTALLED_VERIFIED | `-rwxr-xr-x`, 124909296 B |
| npm | ja | `/home/kaishinglo/.local/node/bin/npm` → `../lib/node_modules/npm/bin/npm-cli.js` | `10.9.9` | 0 / 0 | INSTALLED_VERIFIED | |
| npx | ja | `/home/kaishinglo/.local/node/bin/npx` → `../lib/node_modules/npm/bin/npx-cli.js` | `10.9.9` | 0 / 0 | INSTALLED_VERIFIED | |
| python3 | ja | `/usr/bin/python3` → `python3.13` | `Python 3.13.5` (sys.version: `3.13.5 (main, Aug 10 2026, 12:06:59) [GCC 14.2.0]`) | 0 / 0 | INSTALLED_VERIFIED | Executable `/usr/bin/python3` |
| pip3 | ja | `/usr/bin/pip3` | `pip 25.1.1 from /usr/lib/python3/dist-packages/pip (python 3.13)` | 0 / 0 | INSTALLED_VERIFIED | |
| ffmpeg | ja | `/usr/bin/ffmpeg` | `ffmpeg version 7.1.5-0+deb13u1 Copyright (c) 2000-2026 the FFmpeg developers` (+ gcc-14/Configuration-Folgezeilen) | 0 / 0 | INSTALLED_VERIFIED | Debian-Build, GPL/ffmpeg-typische Libs in Config-Zeile |
| ffprobe | ja | `/usr/bin/ffprobe` | `ffprobe version 7.1.5-0+deb13u1 Copyright (c) 2007-2026 the FFmpeg developers` | 0 / 0 | INSTALLED_VERIFIED | Gleiche Version wie ffmpeg |
| whisper (CLI) | nein | — | — | command-v 1 | NOT_FOUND | Auch `~/.local/bin/whisper`: ls „No such file or directory“; Python-Import `whisper` Exit 1 `ModuleNotFoundError` |
| faster-whisper (Import) | nein | — | — | Import Exit 1 | NOT_FOUND | `ModuleNotFoundError: No module named 'faster_whisper'`; kein Binary geprüft/gefordert |
| yt-dlp | nein | — | — | command-v 1; Import `yt_dlp` Exit 1 | NOT_FOUND | CLI fehlt, `~/.local/bin/yt-dlp` fehlt, Python-Modul `yt_dlp` fehlt |
| ollama | nein | — | — | command-v 1 | NOT_FOUND | `--version` nicht ausführbar (kein Binary); per Scope kein `serve`/`pull`, keine Service-Prüfung. Lokale Runtime ≠ ggf. Cloud-API-Pfad der App (andere Zelle) |
| gh | ja | `/usr/bin/gh` | `gh version 2.46.0 (2025-01-13 Debian 2.46.0-3)` | 0 / 0 | INSTALLED_VERIFIED | |
| git | ja | `/usr/bin/git` | `git version 2.47.3` | 0 / 0 | INSTALLED_VERIFIED | |
| psql | ja | `/usr/bin/psql` → `../share/postgresql-common/pg_wrapper` | `psql (PostgreSQL) 17.12 (Debian 17.12-0+deb13u1)` | 0 / 0 | INSTALLED_VERIFIED | Nur Client-Version; **kein DB-Connect** per Scope → Server-Liveness UNKNOWN_BLOCKED (s.u.) |
| pg_isready | ja (Binary) | `/usr/bin/pg_isready` → `../share/postgresql-common/pg_wrapper` | — (per Auftrag nur Binärvorhandensein) | command-v 0 | PRESENT_UNVERIFIED | Nicht ausgeführt, kein Connect-Versuch |
| docker | nein | — | — | command-v 1 | NOT_FOUND | Kein Daemon-Client in PATH |
| docker compose | nein | — (auch `docker-compose` command-v 1) | — | command-v 1 (beide) | NOT_FOUND | `docker compose version` nicht ausführbar, weil `docker` fehlt; kein Startversuch |
| chromium | ja | `/usr/bin/chromium` (5064 B, `-rwxr-xr-x`) | `Chromium 156.0.8078.79 built on Debian GNU/Linux 13 (trixie)` | 0 / 0 | INSTALLED_VERIFIED | Wrapper-Skriptgröße; Version läuft |
| chromium-browser | nein | — | — | command-v 1 | NOT_FOUND | |
| google-chrome | nein | — | — | command-v 1 | NOT_FOUND | Auch `/opt/google/chrome/chrome`: ls „No such file or directory“ (Exit 2 für den ls-Aufruf mit beiden Pfaden) |
| google-chrome-stable | nein | — | — | command-v 1 | NOT_FOUND | |
| chrome | nein | — | — | command-v 1 | NOT_FOUND | |
| playwright (CLI) | nein | — | — | command-v 1; Python-Import Exit 1 | NOT_FOUND | CLI + Python-Modul fehlen; Repo-`node_modules`-Pakete s.u. ebenfalls NOT_FOUND; `~/.local/bin/playwright` fehlt |
| playwright Browser-Cache | ja (Verzeichnisse) | `~/.cache/ms-playwright` | Verzeichnis-Listing, keine ausgeführte Version | ls Exit 0 | PRESENT_UNVERIFIED | Enthält: `chromium-1169`, `chromium-1255`, `chromium-1260`, `chromium_headless_shell-1169/-1255/-1260`, `ffmpeg-1011`, `ffmpeg-1013`, `.links` (jeweils `drwxr-xr-x`). Browser-Binaries nicht ausgeführt (nur `ls` per Scope) |
| tesseract | nein | — | — | command-v 1 | NOT_FOUND | |
| convert (ImageMagick) | nein | — | — | command-v 1 | NOT_FOUND | |
| magick (ImageMagick) | nein | — | — | command-v 1 | NOT_FOUND | |
| sox | nein | — | — | command-v 1 | NOT_FOUND | |
| espeak | nein | — | — | command-v 1 | NOT_FOUND | |
| espeak-ng | nein | — | — | command-v 1 | NOT_FOUND | |
| piper | nein | — | — | command-v 1 | NOT_FOUND | Auch `~/.local/bin/piper` nicht vorhanden |
| vercel | ja | `/home/kaishinglo/.local/node/bin/vercel` → `../lib/node_modules/vercel/dist/vc.js` | `Vercel CLI 68.2.0 (native)` / `68.2.0` | 0 / 0 | INSTALLED_VERIFIED | Global unter lokalem Node installiert; kein Deploy/Call ausgeführt |
| opencode | ja | `/home/kaishinglo/.opencode/bin/opencode` | `opencode v2.2.5` | 0 / 0 | INSTALLED_VERIFIED | 252713136 B Binary |
| deno | nein | — | — | command-v 1 | NOT_FOUND | Auch `~/.local/bin/deno` fehlt |
| bun | nein | — | — | command-v 1 | NOT_FOUND | Auch `~/.local/bin/bun` fehlt |
| java | nein | — | — | command-v 1 | NOT_FOUND | |
| sqlite3 | nein | — | — | command-v 1 | NOT_FOUND | |
| curl | ja | `/usr/bin/curl` | `curl 8.14.1 (x86_64-pc-linux-gnu) libcurl/8.14.1 OpenSSL/3.5.7 ...` (1. Zeile gekürzt) | 0 / 0 | INSTALLED_VERIFIED | Kein Netzcall ausgeführt |
| jq | nein | — | — | command-v 1 | NOT_FOUND | Auch `~/.local/bin/jq` fehlt |

Alle `NOT_FOUND`-Einträge erfüllen das Kriterium: `command -v <tool>` Exit 1 unter dem oben verbatim dokumentierten PATH.

## Node-Module: Haupt-Repo (`/home/kaishinglo/ugc-affiliate-creator-clipping-os/node_modules`)

`node_modules` existiert (`drwxr-xr-x`, Dec 14 21:47). Versionen aus den jeweiligen `package.json` gelesen (kein `node`-Import/Ausführen der Pakete):

| Paket | Status | Version verbatim | Pfad | Anmerkung |
|---|---|---|---|---|
| fastify | INSTALLED_VERIFIED (FS) | `5.12.7` | `node_modules/fastify/package.json` | Physisch installiert |
| prisma | INSTALLED_VERIFIED (FS) | `7.10.1` | `node_modules/prisma/package.json` | Physisch installiert |
| @prisma/client | INSTALLED_VERIFIED (FS) | `7.10.1` | `node_modules/@prisma/client/package.json` | Physisch installiert |
| remotion | NOT_FOUND | — | `node_modules/remotion/package.json` fehlt | **Auffällig** |
| @remotion/cli | NOT_FOUND | — | `node_modules/@remotion/cli/package.json` fehlt | Scope-Verzeichnis `@remotion` existiert nicht |
| @remotion/renderer | NOT_FOUND | — | `node_modules/@remotion/renderer/package.json` fehlt | |
| @remotion/player | NOT_FOUND | — | `node_modules/@remotion/player/package.json` fehlt | |
| playwright | NOT_FOUND | — | `node_modules/playwright/package.json` fehlt | Trotz Browser-Cache (s.o.) |
| @playwright/test | NOT_FOUND | — | `node_modules/@playwright/test/package.json` fehlt | |
| typescript | INSTALLED_VERIFIED (FS) | `5.9.3` | `node_modules/typescript/package.json` | |
| vitest | INSTALLED_VERIFIED (FS) | `5.0.5` | `node_modules/vitest/package.json` | Version verbatim wie gelesen |
| eslint | INSTALLED_VERIFIED (FS) | `9.39.5` | `node_modules/eslint/package.json` | |

**`.bin`-Vermerk (AGENTS.md Termux-Hinweis):** In dieser Linux-penguin-Shell zeigen die Symlinks auf ausführbare Ziele — Stichprobe `ls -l`:
`eslint → ../eslint/bin/eslint.js`, `prisma → ../prisma/build/index.js`, `tsc → ../typescript/bin/tsc`, `vitest → ../vitest/vitest.mjs` (zusätzlich `tsx → ../tsx/dist/cli.mjs` vorhanden); Ziel-Dateien sind `-rwxr-xr-x`. Kein `.bin/playwright` (Paket fehlt). Die AGENTS.md-Warnung (`.bin` ggf. nicht ausführbar unter Android/Termux, Node-Entrypoints bevorzugen) manifestiert sich in dieser Stichprobe **nicht**; Ausführung der `.bin`-Tools wurde per Scope nicht getestet.

## Node-Module: Kanonischer Kandidat (`/home/kaishinglo/ugc-worktrees/orchestrator-v32-20261216T2105Z`)

- Worktree-Verzeichnis existiert (`drwxr-xr-x`, Dec 17 07:51).
- `node_modules` ist ein **Symlink** → `/home/kaishinglo/ugc-affiliate-creator-clipping-os/node_modules` (Dec 16 21:07). **Keine eigenständige Installation.**
- Stichprobe (gleiche Pakete, nur `package.json` gelesen): identisch zum Haupt-Repo — `fastify 5.12.7`, `prisma 7.10.1`, `@prisma/client 7.10.1`, `typescript 5.9.3`, `vitest 5.0.5`, `eslint 9.39.5` vorhanden; `remotion`, `@remotion/{cli,renderer,player}`, `playwright`, `@playwright/test` NOT_FOUND; `@remotion`-Scope: NONE.

## Auffälligste Lücken

1. **Kein lokales Ollama-Binary** — lokale Inferenz ist auf diesem Host nicht auszuführen; App-seitige Ollama-Nutzung (Cloud/Key-Pfad laut AGENTS.md) ist eine andere Zelle und wurde hier nicht geprüft.
2. **Keine Transkriptions-/Ingest-Tools lokal** — `whisper`, `faster-whisper`, `yt-dlp` (CLI + Python) alle NOT_FOUND.
3. **Remotion im Repo nicht installiert** — `remotion`/`@remotion/*` in beiden `node_modules`-Stichproben NOT_FOUND (Media-Render-Pfad hängt ggf. an anderem Ort/anderer Annahme — Querschnitt mit anderen Zellen nötig).
4. **Playwright-Paket fehlt trotz Browser-Cache** — Cache mit 3 Chromium-Revisionen (1169/1255/1260) liegt vor, aber weder CLI noch Repo-Pakete; Cache vermutlich aus Fremdprojekt/älterem Stand.
5. **Kein Docker/Compose, kein Java/Deno/Bun, kein sqlite3, kein jq** — Container- und Zusatz-Runtimes nicht verfügbar.
6. **Keine Medien-Zusatztools** — `tesseract`, `convert`/`magick`, `sox`, `espeak`/`espeak-ng`/`piper` alle NOT_FOUND.
7. **Dünne Ressourcenbasis** — 2 Kerne, 6,5 GB RAM (≈1,3 GB available im Snapshot), 0 Swap, Root-FS 67 % belegt.
8. **Postgres-Serverstatus offen** — Client (`psql` 17.12) + `pg_isready`-Binary vorhanden, Liveness per Scope (kein Connect) ungeprüft → `UNKNOWN_BLOCKED` für Server-Erreichbarkeit, nicht fürs Binary.

## Blocker (diese Zelle)

- **Kein Blocker für die Inventur selbst** — alle geforderten Checks read-only ausführbar.
- **UNKNOWN_BLOCKED:** PostgreSQL-Server-Liveness (per Scope verboten zu verbinden) und Playwright-Browser-Ausführbarkeit (nur `ls` erlaubt) — jeweils als `PRESENT_UNVERIFIED` geführt, nicht als PASS gewertet.
- Keine Installs/Downloads/Service-Starts wurden (auch nicht zur Beseitigung obiger Lücken) ausgeführt.
