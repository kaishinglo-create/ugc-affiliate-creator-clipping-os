# MT-003 FINAL Gates — Zelle A (qa-e2e Retry)

- **Task-ID:** MT-003 (B03-SYSTEM-SECURITY-REPROOF, IMPLEMENTED_UNVERIFIED, selectable)
- **Agent Name:** qa-e2e (Zelle A)
- **Actual Status:** PASS (lokale Batterie, 3/3 Läufe grün; keine Produkt-/Test-Edits)
- **Implemented Changes:** keine Produktcode-Änderungen, keine Test-Edits; nur Gate-Ausführung + dieser Report
- **Modified Files:** ausschließlich `.mece/cell3-mt003-gates.md` (dieser Report, neu)
- **HEAD / WIP:** `5e8f8a4`, vorbestehender dirty WIP erhalten (u. a. vor Laufbeginn `M tests/discovery.test.ts`, `?? tests/config.test.ts`); Ergebnisse gelten daher für den Worktree-Stand zur Laufzeit, nicht isoliert für clean HEAD. Keine Commits/Push/Deploy/Downloads.
- **Node:** v22.23.5
- **Test Commands / Exit Codes / Test Results:**

  1. `node node_modules/vitest/vitest.mjs run tests/config.test.ts tests/redaction.test.ts tests/static-file-hardening.test.ts tests/media-error-redaction.test.ts tests/media-download-pinning.test.ts`
     - Exit Code: **0**
     - Test Files: **5 passed (5)** — Tests: **22 passed (22)**
     - Vitest Duration: **17.08s** (Start 08:04:05); Wall (Datums-Sekunden): 20s
  2. `node node_modules/vitest/vitest.mjs run tests/discovery.test.ts`
     - Exit Code: **0**
     - Test Files: **1 passed (1)** — Tests: **1 passed (1)**
     - Vitest Duration: **19.36s** (Start 08:04:27); Wall: 22s
  3. `node node_modules/vitest/vitest.mjs run tests/workspace-isolation.test.ts`
     - Exit Code: **0**
     - Test Files: **1 passed (1)** — Tests: **5 passed (5)**
     - Vitest Duration: **19.11s** (Start 08:04:51); Wall: 21s

- **Gesamtzählung ohne Doppelzählung:** Die drei Läufe sind dateidisjunkt (7 verschiedene Dateien, keine Überlappung) → **7 Test Files passed, 28 Tests passed** (22 + 1 + 5), 0 failed.
- **Rot-Schläge:** keine. Keine fehlgeschlagene Assertion Datei/Testname zu reporten; nichts repariert oder abgeschwächt.

## Statische Test-Existenz (grep, nur Existenz — nicht mitgelaufen, wenn nicht oben genannt)

### F-07 — `validateBrowserUrl` / 169.254 / private IP in `tests/`
- `tests/browser-ssrf-hardening.test.ts:2` importiert `validateBrowserUrl` aus `../src/browser-gateway.js`.
  - `:5` `it('blocks literal loopback, private and metadata addresses in every notation')` — u. a. `:12` `169.254.169.254`, `:13` `10.1.2.3`, `:14` `192.168.1.1`, Assertion `:17` `rejects.toThrow('URL_HOST_NOT_ALLOWED')`.
  - `:21` `it('rejects unsupported protocols and embedded credentials')` (`:22` FTP, `:23` Credentials).
  - `:26` `it('resolves hostnames and accepts a genuinely public target')` (`:27` public https resolves).
  - **Status:** Existenz belegt; diese Datei lief in dieser Batterie **nicht** mit.
- Mitgelaufen (Lauf 1) als ausgeführte private/169.254-Evidenz: `tests/media-download-pinning.test.ts` — `:16` Import `isPrivateAddress`; `:56` `it('classifies reserved IPv4/IPv6 ranges and embedded IPv4 forms fail-closed')` mit `:58` u. a. `10.0.0.1`, `127.0.0.1`, `169.254.169.254`, `100.64.0.1`, `192.0.0.1`; `:63`/`66` true/false; `:81` `it('pins IPv6 answers and rejects private, mixed or mismatched-family answers')`; `:89` gemischte Antwort inkl. `10.0.0.1`; `:100` Rebinding-Antwort `169.254.169.254`; `:146` `it('rejects a pinned-path redirect to a private address before any follow-up')`.
- Nur Existenz (nicht mitgelaufen): `tests/media-download.test.ts:35` `it('classifies private, reserved and mapped addresses as blocked')`, `:36-40` u. a. `10.1.2.3`, `172.16.0.1`, `192.168.1.1`, `169.254.169.254` → `isPrivateAddress(...)` true, Public false; `:48` `assertPublicUrl('http://169.254.169.254/latest/meta-data')`.

### F-08 — `runBinary` / SIGKILL / FFMPEG_TIMEOUT in `tests/`
- `tests/video-pipeline.test.ts:15` importiert u. a. `runBinary` aus `../src/video/clipping.js`.
  - `:271` `it('runBinary kills a hung ffmpeg and reports FFMPEG_TIMEOUT instead of hanging forever')`
  - `:277` `await expect(runBinary('ffmpeg', [], 250)).rejects.toMatchObject({ ... })` mit `:279` `message: 'FFMPEG_TIMEOUT'`, `:282` `expect(Date.now() - started).toBeLessThan(4000)`.
  - Abgrenzung: `:46`/`:83` nennen die Env-Variable `FFMPEG_TIMEOUT_MS` (anderer String als die Fehler-`message` `FFMPEG_TIMEOUT`).
- **`SIGKILL` in `tests/`: NONE** (grep ohne Treffer). Indirekt über Timeout-Verhalten getestet (s. o.). Implementierung: `src/video/clipping.ts:252` und `:257` `child.kill('SIGKILL')`.
- **Status:** Existenz belegt (`video-pipeline.test.ts` lief in dieser Batterie **nicht** mit).

### F-01 — `modelPath` in `tests/`
- `tests/transcription.test.ts` — `modelPath` bei `:43` in `:33` `it('reports NOT_CONFIGURED instead of fabricating a transcript')`, bei `:72` in `:51` `it('uses a real local binary output and derives highlights from that file')`, bei `:107` in `:87` `it('prefers real whisper SRT timestamps over untimed txt output')`.
- `tests/transcription-language.test.ts` — `:75` in `:72` `it('refuses to use English-only weights for German even when explicitly supplied')` (`modelPath: english` → `WHISPER_MULTILINGUAL_MODEL_REQUIRED`); `:103` und `:109` in `:97` `it('clamps whisper threads to two unless the operator raises the cap')` (jeweils `modelPath: english`).
- **Status:** Existenz belegt; diese Dateien liefen in dieser Batterie **nicht** mit.

- **Evidence Paths:** `.mece/cell3-mt003-gates.md` (dieser Report); Lauf-Ausgaben in dieser Session dokumentiert (Kommando/Exit/Dauer oben).
- **Remaining Findings:** Keine Failures in der ausgeführten Batterie. Explizite Lücken dieser Zelle: F-07-`validateBrowserUrl` (`browser-ssrf-hardening.test.ts`), F-08 (`video-pipeline.test.ts`) und F-01 (`transcription*.test.ts`) sind nur Existenz-belegt, nicht in dieser Batterie ausgeführt. F-10/DB-Probe und F-Code-Audit bewusst an parallele Zelle B delegiert, hier nicht dupliziert.
- **Blockers:** keine für diese Batterie (kein Timeout, kein Quota-/Modellfehler in dieser Session).
- **Regression Risks:** Läufe erfolgten gegen dirty Worktree @`5e8f8a4` (s. o.); ein clean-HEAD-Reproof ist damit nicht ersetzbar. `workspace-isolation` lokal ausgeführt — RLS-Aussage lokal ggf. schwächer als CI (Bekannter Umgebungshinweis); grüner lokaler Lauf ≠ CI-RLS-Beweis.
- **Recommended Next Action:** Batterie als lokalen Gate-Anteil für MT-003-Final akzeptieren (**7 Files / 28 Tests, alle PASS**). Für eine allein auf dieser Batterie + Zell-B-Evidenz beruhende Finalaussage „Each F-01..F-10 has current evidence or explicit gap“ entweder (a) `browser-ssrf-hardening.test.ts`, `video-pipeline.test.ts`, `transcription.test.ts`, `transcription-language.test.ts` noch ausführen lassen **oder** (b) im Final explizit als existence-only/Gap gegen die Zell-B-/Vor-Evidenz mappen. Ausgeführte private-IP/169.254-Evidenz liegt bereits via `media-download-pinning.test.ts` (Lauf 1) vor.
