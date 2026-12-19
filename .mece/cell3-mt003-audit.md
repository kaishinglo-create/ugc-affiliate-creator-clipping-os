# MT-003 — Zelle B (Welle 3): F-01..F-10 Final-Audit + frische F-10-Probe

- **Task-ID:** MT-003 (Zelle B, P0) | **Parent:** build-agents | **Datum:** 2026-12-10
- **Modus:** READ-ONLY (Grep/Read/Git-Status) + F-10-Probe (nur 3 erlaubte SELECTs, Skript gelöscht). Einzige Writes: diese Datei + temporäres `cell3-f10-probe.mjs` (gelöscht, s.u.). Keine src/tests/public/State-Edits, keine DB-Schreiboperationen, keine DATABASE_URL/Secrets ausgegeben, kein Commit/Push/Deploy/Download.
- **Basis gelesen:** `docs/completion/master-a-t/evidence/MT-003-F01-F10-reproof.md` (inkl. Continuation 2026-12-10, Z.37-52) + `.mece/repair-mt003-f09.md`.
- **Status-Definition (B):** VERIFIED_LOCAL = Kontrollcode heute zeilengenau bestätigt **und** direkter Test/Probe-Beleg vorhanden (frische B-Probe, dokumentierter PASS-Lauf bei unverändertem Code, oder interner Repair-/Parent-Nachweis). PARTIAL = Code bestätigt, aber ein lokaler Nachweis fehlt (Regressions-Test für einen Zweig / Lauf an Zelle A delegiert / Live-E2E offen). EXPLICIT_GAP = nur mit Freigabe/Umgebung schließbar (Live-Netz, Prod). **Von B nicht gefahrene Tests sind als solche markiert — keine erfundenen PASS.**

## Ergebnistabelle

| ID | Status (B) | Kontrollcode (Datei:Zeile) | Test-/Probe-Referenz |
|---|---|---|---|
| F-01 | **PARTIAL** (Code VERIFIED, HTTP-Regressionstest fehlt) | `src/index.ts:3244-3262` Handler ohne `body.modelPath`; Kommentar `:3256-3257`. Zweiter Callsite `:3558-3567` ebenso ohne. Intern: `src/transcription.ts:170-171` "API clients cannot supply one", `:222-235` Server-Env-Auswahl | **Kein** HTTP-Test schickt `modelPath` (s. Detail). Nur Direktaufrufe der internen API |
| F-02 | **VERIFIED_LOCAL** | `src/media-workspace.ts:5` Import `redactText`; `:85-90` `scrubClientText`; `:97-112` `mediaErrorBody` (Allowlist-Details, Pfad-/Stderr-Scrub) | `tests/media-error-redaction.test.ts:5-31` (2 Fälle). PASS dokumentiert `MT-003-F01-F10-reproof.md:7,16` (2026-12-09); Dateien heute git-clean. Frischer Lauf: **Zelle A** (B nicht gefahren, auf Anweisung) |
| F-03 | **VERIFIED_LOCAL** | `lib/static-files.ts:1` `lstat/realpath`; `:16` NUL-Check; `:25-27` lexical containment `root+sep`; `:31-36` `lstat` + Symlink-Reject; `:40-46` `real !== lexical` Reject | `tests/static-file-hardening.test.ts:19-44` (Escape-/Inside-Symlinks, Parent-Link, Traversal). PASS dokumentiert `reproof.md:7,17`; heute git-clean. Lauf heute: nicht von B (kein Auftrag) |
| F-04 | **PARTIAL** (Code+Test bestätigt; Lauf = Zelle A) | `src/config.ts:24-34` `loadConfig`: kein Fallback, `<32` wirft in **jeder** Umgebung | `tests/config.test.ts:41-48` (fehlend/kurz/lang) + `:50-59` Prod-DB. Datei heute untracked (`??`). B-Lauf: **nein** (Zelle A) |
| F-05 | **VERIFIED_LOCAL** | `lib/redaction.ts:10-14` Muster; `:17-24` `redactText`; `:45-64` `redactData`; `:67-77` `redactError` | `tests/redaction.test.ts:12-55` (+Audit-Persistenz `:57-78`, DB-schreibend → Lauf Zelle A). PASS dokumentiert `reproof.md:7,19`; heute git-clean |
| F-06 | **PARTIAL** (Code+Test bestätigt; Lauf = Zelle A) | `src/config.ts:16-22` `resolveTrustProxy`: unset/invalid → `false`; nur `true/1`→true, `loopback`, Ziffern→Hop-Count | `tests/config.test.ts:24-37` (fail-closed unset/'',`yes`,`loopback-extra`; explizit loopback/2/true/1). B-Lauf: **nein** (Zelle A) |
| F-07 | **PARTIAL** (Literal/DNS-Code bestätigt; DNS→privat-Zweig ungetestet) | `src/browser-gateway.ts:72-81` PRIVATE_HOST_PATTERNS (127./10./192.168./172.16-31/169.254./0./localhost/local/internal); `:96-121` IPv4-Ranges inkl. `169.254.0.0/16:110`; `:123-152` IPv6/Mapped; `:154-156` `isBlockedHost`; `:158-177` DNS `lookup` 3s-Timeout; `:348-365` `validateBrowserUrl` (http/https `:355`, Credentials `:356`, Host `:359`, DNS-Auflösung+Block `:360-363`) | `tests/browser-ssrf-hardening.test.ts:5-28` direkt: Literal-Notation inkl. `169.254.169.254:12`, `10.1.2.3:13`, `2130706433`, `0x7f000001`, `[::ffff:127.0.0.1]`, ftp/user:pass, public host; plus `tests/browser-gateway.test.ts:47-51` (127.0.0.1 via Route →400). **Kein** Test mit Hostname→private-DNS-Antwort (kein DNS-Stub) |
| F-08 | **PARTIAL** (Code+Test bestätigt; frischer Lauf ausstehend) | `src/video/clipping.ts:200-208` Default 120_000, ENV-clamped 1000..600000; `:211-219` Signatur `timeoutMs` param + Clamp; `:241` `spawn(...,{shell:false})`; `:250-254` Abort→SIGKILL; `:255-263` Timeout→SIGKILL+`FFMPEG_TIMEOUT` | `tests/video-pipeline.test.ts:271-283`: Sleeper-Double (`exec sleep 5`), `runBinary('ffmpeg',[],250)` → erwartet Clamp `timeoutMs:1000`, `<4000ms`. Test existiert + Signatur erlaubt Klein-Timeout (Clamp-Min 1000, kein 120s-Warten nötig). B-Lauf: **nein** |
| F-09 | **PARTIAL** (offline VERIFIED_LOCAL, Live-E2E = EXPLICIT_GAP) | Issuer `src/discovery.ts:355-359` `args=[client,'--',query]` (+`--cursor`,`--worker`); Parser `pilots/api-anything/smoke.mjs:30-55` `parseClientArgs` (Separator überall skip `:38`, `--worker:39-42`, `--cursor:43-50`), Main-Guard `:57-63,104` | Issuer-Test `tests/discovery.test.ts:43-53` (`--help` positional, argv[0]=='--'); Offline-Parser-Probe 14/14 + Parent 6/6 dokumentiert `.mece/repair-mt003-f09.md:79-108`, `reproof.md:50-51`; Discovery-Suite Parent 4 Files 9/9 (`reproof.md:51`). **Heute von B nicht neu gelaufen** (nur Code gelesen). Live-E2E (`server.mjs` fetcht live YouTube) **nicht** gelaufen, Netz-Freigabe nötig |
| F-10 | **VERIFIED_LOCAL** (Prod = EXPLICIT_GAP) | CI ` .github/workflows/ci.yml:55` `CREATE USER ugc_os_app ... NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE` (Passwort hier nicht wiedergegeben); CI-URL-User `:29` | **Frische B-Probe heute** (s.u.): `ugc_os_app/false/false`, Exit 0. RLS-Verhaltenstest PASS 5/5 dokumentiert `reproof.md:51` + `.mece/cell-mt003.md:91-94` (heute von B nicht neu gelaufen) |

## Detail je Finding

### F-01 — `body.modelPath` wird nirgends aus dem Request gelesen (PARTIAL nur wegen fehlendem HTTP-Test)
- Grep `modelPath` in `src/`: nur `src/index.ts:3256` (Kommentar) + interne API `src/transcription.ts:171,224,307,311`. Grep in `tests/`: nur Direktaufrufe `tests/transcription.test.ts:43,72,107`, `tests/transcription-language.test.ts:75,103,109` — **kein** Test, der ein `modelPath`-Feld im HTTP-Body schickt und Ignorierung/Server-Modell assertiert. `tests/media-api.test.ts:118-123` trifft den Endpoint nur ohne `modelPath` (`missing.wav`→400 `MEDIA_NOT_FOUND`).
- Handler `src/index.ts:3244-3268`: Allowlist `audioName` (via `workspaceMediaPath:3254`), `outputDir` (Workspace-Root `:3255`), `language` (normalisiert `:3252`), `threads/keywords/minScore :3259-3261`. Kein Spread von `body`, kein `body.modelPath`. Zweiter Callsite im Media-Job-Pfad `src/index.ts:3558-3567` ebenso ohne.
- Intern legitim: `src/transcription.ts:170-171` dokumentiert explizit, dass nur vertrauenswürdige lokale Caller `modelPath` setzen dürfen; Server-Auswahl sonst ENV (`:228-235` WHISPER_MODEL_MULTILINGUAL bzw. WHISPER_MODEL-Pfad danach).
- **Minimaler Test-Design-Vorschlag (kein Edit durch B):** `WHISPER_BIN`-Double (wie `tests/transcription.test.ts:59-67`) + `WHISPER_MODEL=<server-model>` setzen; `POST /api/media/transcription/audio` mit `{audioName:'ok.wav', modelPath:'/tmp/evil.bin'}` injecten; assertieren, dass die argv-log des Doubles das Server-Modell enthält und **nicht** `evil.bin`. Schließt die Testlücke ohne Netz/DB-Schreibpfad über den bestehenden media-api-Fixture verbundbar (Workspace-Fixture wie `tests/media-api.test.ts`).

### F-02 / F-05 — Redaktion (VERIFIED_LOCAL, Lauf-Delegation an A)
- Pfade bestätigt: Zentral `lib/redaction.ts:17-77`; Media-Pfad `src/media-workspace.ts:85-112` (`redactText` + Pfad-Regex-Scrub + Allowlist: nur sanitisiertes `binary`, Integer-`exitCode`, sanitisiertes `signal`, regex-geprüftes `reason` — `path`/`stderr` gelangen nie in den Body).
- Tests sind exakt `tests/media-error-redaction.test.ts` (2 Fälle: Pfad/Stderr/Token-Leak-Verbot + stabile Klassifikation) und `tests/redaction.test.ts` (Secret-Assignments/JWT/URL-Creds/Bearer, strukturierte Daten, Stacks, Audit-Persistenz). B hat **keine** Läufe gefahren (Anweisung: Zelle A fährt parallel; `redaction.test.ts` schreibt/löscht zudem eine Audit-Zeile in der lokalen DB, `:57-77`).

### F-03 — Static-Files (VERIFIED_LOCAL)
- `lib/static-files.ts` vollständig gelesen (48 Zeilen): NUL-Reject `:16`, Root-Realpath `:20`, Lexical-Containment via `root+sep` `:25-27`, `lstat`+`isSymbolicLink`-Reject `:31-36`, Realpath==Lexical sonst Reject `:40-46` (fängt Parent-Dir-Symlinks). Test `tests/static-file-hardening.test.ts:19-44` deckt Outside-Escape, Inside-Symlink, Nested-Link, Root-Link, Traversal.

### F-04 / F-06 — Config (PARTIAL pending Zelle-A-Lauf)
- `src/config.ts:30-34`: Kommentar + Throw ohne Env-Unterscheidung — kein statischer Dev-Fallback, in allen Umgebungen ≥32. `resolveTrustProxy :16-22` fail-closed `false` als Default.
- `tests/config.test.ts` existiert heute (untracked `??` laut Git-Status) mit allen genannten Fällen `:24-59`. Da B per Anweisung keinen Lauf fährt, bleibt der frische PASS-Nachweis bei Zelle A; wird A PASS melden, ist F-04/F-06 auf VERIFIED_LOCAL hebbar. (Hashdeckel: `loadConfig` akzeptiert exakt 32? Prüfung ist `<32` wirft, also 32 ok — Test nutzt 40 (`LONG_SECRET:6`) + `short`; exakter 32-Grenzfall ist im Test nicht assertiert, Code-Lesung eindeutig.)

### F-07 — Browser-SSRF (PARTIAL: DNS-Zweig ohne Test)
- Code wie Tabelle. Zuordnung: Literal-Private/Metadata/Notation/Protokoll/Credentials sind durch `tests/browser-ssrf-hardening.test.ts:5-28` direkt abgedeckt (diese Datei ist der einschlägige Test, nicht nur `browser-gateway*.test.ts`). Route-Ebene: `tests/browser-gateway.test.ts:47-51`.
- **Lücke:** Hostname, der per DNS auf privat zeigt (`resolveHostAddresses :158-177` → `isBlockedAddress :360-363`), hat keinen gestubten Test; der dritte Testfall `:26-28` assertiert nur Public-Auflösung (`example.com`, braucht zudem DNS-Netz im Lauf — Restrisiko Flakiness offline).
- **Minimaler Test-Design-Vorschlag:** `vi.mock('node:dns')` mit `lookup`-Callback, der für `evil.example` `[{address:'169.254.169.254',family:4}]` liefert → `validateBrowserUrl('http://evil.example/')` muss `URL_HOST_NOT_ALLOWED` werfen; Gegenfall Public-IP → resolved. Import-Stil (`import {lookup} from 'node:dns'` `src/browser-gateway.ts:3`) ist Vitest-mockbar, ohne Produktcode-Refactor testbar.

### F-08 — `runBinary` Timeout/SIGKILL (PARTIAL pending Lauf; testbar ohne 120s)
- Code wie Tabelle (`src/video/clipping.ts:200-297` gelesen): ENV-Default 120000 geclampt 1000..600000 `:203-208`; expliziter Parameter wird auf min. 1000 geclampt `:219` (`250 → 1000`); `shell:false` explizit `:241`; SIGKILL bei Abort `:252` und Timeout `:257`; Errors tragen `timeoutMs`+begrenztes Stderr `:258-262`.
- Test existiert bereits und nutzt genau die Signatur: `tests/video-pipeline.test.ts:271-283` (Sleeper `exec sleep 5`, Param 250, erwartet `FFMPEG_TIMEOUT` + `timeoutMs:1000`, Dauer `<4000ms`). **Kein** EXPLICIT_GAP/Testbarkeits-Defekt: Klein-Timeout ist über den Parameter erreichbar, Untergrenze ehrlich 1000ms. SIGKILL selbst ist im Test indirekt (Prozess endet statt 5s/120s zu hängen); ein expliziter Signal-Assert wäre nur möglich, wenn das Double sein eigenes Signal loggt — optional, nicht blockierend.

### F-09 — Discovery `--` (PARTIAL; offline verifiziert, Live-E2E EXPLICIT_GAP)
- Issuer `src/discovery.ts:355-359` unverändert vorhanden (Kommentar `:355-356`); zugehörige Rückvalidierung/Schema s. `.mece/cell-mt003.md:21-35` (heute nicht neu geprüft, nur Guard-Zeilen gelesen).
- Parser-Fix existiert noch: `pilots/api-anything/smoke.mjs:30-55` `export function parseClientArgs`, Separator-Skip überall `:38`, Import-Guard `:57-60,104`; Hauptpfad übergibt `process.argv.slice(2)` `:63`. Datei ist heute `M` im Git-Status (Repair aus Welle 1, uncommitted — Parent muss das beim Commit berücksichtigen).
- Offline-Belege (dokumentiert, von B heute **nicht** wiederholt): `.mece/repair-mt003-f09.md:79-108` 14/14 Parser-Fälle Exit 0, Import-seiteneffektfrei `:110-118`; Issuer-Test `tests/discovery.test.ts:43-53`. **EXPLICIT_GAP:** Live-E2E `node pilots/api-anything/smoke.mjs -- '<q>' --worker` gegen `server.mjs` (Live-Fetch YouTube) erfordert separate Netzwerk-Freigabe; schließt nur ein Lauf mit Freigabe (Exit 0 + Tier-1-JSON `ok:true`) oder freigegebener Mock/Proxy.

### F-10 — Frische Read-Only-Probe (diese Zelle, heute gemessen)

Skript `cell3-f10-probe.mjs` (Repo-Root, temporär): `import 'dotenv/config'` + `import {Pool} from 'pg'` (`node_modules/pg` vorhanden); **ausschließlich** diese 3 SELECTs:
1. `select current_user::text as current_user`
2. `select rolsuper from pg_roles where rolname = current_user`
3. `select rolbypassrls from pg_roles where rolname = current_user`

Keine URL/Secrets ausgegeben; Fehlerpfad gab nur einen Fehlercode aus (nicht eingetreten).

```
$ node cell3-f10-probe.mjs; echo EXIT:$?
current_user=ugc_os_app
rolsuper=false
rolbypassrls=false
EXIT:0
```

Löschung + Verifikation (direkt danach):
```
$ rm cell3-f10-probe.mjs; echo RM_EXIT:$?
RM_EXIT:0
$ test ! -f cell3-f10-probe.mjs && echo TEST_NOT_F_OK
TEST_NOT_F_OK
$ ls cell3-f10-probe.mjs
ls: cannot access 'cell3-f10-probe.mjs': No such file or directory   (LS_EXIT:2)
```

Statisch deckungsgleich: `.github/workflows/ci.yml:55` NOSUPERUSER+NOBYPASSRLS (s. Tabelle). **Erwartung nicht vorweggenommen** — gemessen wurde der Ist-Wert der lokalen `.env`-Rolle. Prod-Rolle bleibt EXPLICIT_GAP (kein Prod-Zugriff per Design; schließt nur derselbe 3-SELECT-Lauf gegen Prod nach Owner-Freigabe).

## EXPLICIT_GAPs / offene Nachweise — was fehlt, wer/was es schließt

| Gap | Was fehlt | Schließt durch |
|---|---|---|
| F-01 HTTP-Test | Request-Level-Regression (`modelPath` im Body ignoriert) | Neuer Test nach Design oben (Zelle mit Test-Scope, Parent vergibt) |
| F-04/F-06 (+F-02/F-05/F-08 frischer Lauf) | Heutiger PASS-Lauf in dieser Welle | **Zelle A** (parallel beauftragt); B meldet nur Code/Test-Existenz |
| F-07 DNS-Zweig | Gestubbter Hostname→privat-Test | Neuer SSRF-Test mit `vi.mock('node:dns')` (Design oben) |
| F-09 Live-E2E | Echter Lauf gegen `server.mjs` → Tier-1-Antwort | Netzwerk-Freigabe (oder freigegebener Mock) + ein Lauf, kein Code nötig |
| F-10 Prod | Rollen-Nachweis Prod-DB | Owner-Freigabe + dieselben 3 SELECTs (read-only) gegen Prod-Rolle |
| F-09/F-10 Dateien | `pilots/api-anything/smoke.mjs` (M) + `tests/config.test.ts` (??) uncommitted | Parent führt Commit-Entscheidung herbei (B committet nicht) |

## Empfehlung an Parent (build-agents)

- **MT-003 als `VERIFIED_PASS` nur als VERIFIED_LOCAL mit dokumentierten Gaps vertreten — nicht als Production-PASS.** Begründung: Alle 10 Kontrollen sind code-seitig heute zeilenbelegt; F-10 ist frisch gemessen; F-02/F-03/F-05 haben dokumentierte PASS-Läufe bei unverändertem Code. **Bedingungen für Parent:**
  1. Zelle-A-Läufe (mind. config/redaction/media-error, ggf. video-pipeline/discovery) liegen mit Exit 0 vor — erst dann F-04/F-06 (und frisch F-02/F-05/F-08) auf VERIFIED_LOCAL heben. Fällt ein Lauf rot aus, ist MT-003 **nicht** VERIFIED_PASS.
  2. F-01 HTTP-Testlücke, F-07 DNS-Zweig, F-09 Live-E2E und F-10 Prod im State/Report als **EXPLICIT_GAPs** führen (nicht als PASS formulieren). F-01/F-07 sind kleine Test-Ergänzungen in einem späteren Test-Scope; F-09-Live/F-10-Prod brauchen Freigaben außerhalb dieser Welle.
  3. F-09-Parser-Fix ist offline verifiziert; wer „F-09 done" sagt, meint Issuer+Parser offline — der Worker-Pfad gegen den echten Client ist erst mit dem Live-Lauf bewiesen.
- Aus B-Sicht (ohne A-Ergebnisse) wäre ein unbedingtes VERIFIED_PASS eine erfundene Aussage — B stuft F-01/F-04/F-06/F-07/F-08/F-09 deshalb heute als PARTIAL ein.

## Von B ausgeführte Kommandos (echte Exit-Codes)

| # | Kommando (Kern) | Exit | Ergebnis |
|---|---|---|---|
| 1 | `grep modelPath` in `src/` (5 Treffer) + `tests/` (6 Treffer) | 0 | s. F-01 |
| 2 | `read`/`grep`: `src/index.ts:3244ff,3558ff`, `lib/static-files.ts`, `lib/redaction.ts`, `src/media-workspace.ts:85-112`, `src/config.ts`, `tests/config.test.ts`, `src/browser-gateway.ts:72-177,348-365`, `tests/browser-ssrf-hardening.test.ts`, `src/video/clipping.ts:200-297`, `tests/video-pipeline.test.ts:271-283`, `src/discovery.ts:340-379`, `pilots/api-anything/smoke.mjs`, `tests/discovery.test.ts` (grep), `.github/workflows/ci.yml:25-64` | 0 | Zeilen wie oben |
| 3 | `grep resolveTrustProxy/SESSION_JWT_SECRET/TRUST_PROXY` in `tests/config.test.ts`; `grep '--'` in `src/discovery.ts`; `grep parseClientArgs` in `smoke.mjs`; `grep ugc_os_app/NOSUPERUSER/NOBYPASSRLS` in `ci.yml`; `grep isBlocked*/resolveHostAddresses/169.254` in `src/browser-gateway.ts`; `glob tests/*redact*`, `tests/browser-gateway*.test.ts` | 0 | s. Tabelle |
| 4 | `git status --porcelain -- <relevante Dateien>` | 0 | `M pilots/api-anything/smoke.mjs`, `M src/browser-gateway.ts`, `M src/index.ts`, `M tests/discovery.test.ts`, `?? tests/config.test.ts`; übrige geprüfte Dateien clean |
| 5 | `cat > cell3-f10-probe.mjs` (temporär) | 0 | Datei erstellt (`CREATE_EXIT:0`, ls 689 Bytes) |
| 6 | `node cell3-f10-probe.mjs` | **0** | `current_user=ugc_os_app`, `rolsuper=false`, `rolbypassrls=false` |
| 7 | `rm cell3-f10-probe.mjs` + `test ! -f …` + `ls …` | 0 / 0 / 2 | Gelöscht + verifiziert (`TEST_NOT_F_OK`); ls-Exit 2 = „No such file" (erwartet) |
| 8 | Vitest-Läufe (config/redaction/media-error/video/discovery/static) | — | **NICHT von B ausgeführt** (F-02/F-04/F-05/F-06: Anweisung/Zelle A; übrige: nur Existenzprüfung beauftragt). Keine PASS-Aussage von B zu diesen Läufen |

*Keine DB-Schreiboperation von B; F-10-Probe ausschließlich die 3 oben genannten SELECTs; keine DATABASE_URL ausgegeben.*
