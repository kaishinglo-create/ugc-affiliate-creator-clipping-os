# Repair Report — MT-003 / F-09 (Reparaturrunde 1/2)

- **Task-ID:** MT-003 / F-09 (Repair Runde 1, Parent: build-agents)
- **Status:** **PASS**
- **Datum:** 2026-12-10
- **Branch/Basis:** `feature/dashboard-pixel-perfect-reference` @ `5e8f8a4` (dirty WIP erhalten, nichts committed/gestaged)
- **Zellentyp:** REPAIR (Reparaturzelle), Parent: build-agents

## 1. Finding (bestätigt durch security-auditor, Parent-verifiziert)

| Ort | Verhalten |
|---|---|
| `src/discovery.ts:355-359` | Issuer baut `args = [client, '--', query]`, optional `'--cursor', cursor`, dann `'--worker'`; `execFile` (`runClient`, kein Shell, `shell:false`). |
| `pilots/api-anything/smoke.mjs:22` (alt) | `query: process.argv[2] ?? default` → bei `--`-Vertrag wurde die Query zum Literal `'--'`. |
| `pilots/api-anything/smoke.mjs:27` (alt) | `process.argv[3] === '--worker'` → Flag wurde bei `--`-Vertrag nie erkannt (Position verschoben, sobald `--cursor` mitkam). |
| `pilots/api-anything/server.mjs:78-80` | akzeptiert `cursor` bereits als optionales Tier-1-No-op (kein Server-Fix nötig). |

Klassifikation: **funktional falsch, fail-sicher** (kein Exploit, kein Injection-Pfad — argv wird nicht durch eine Shell interpretiert). Trotzdem blockiert es den Worker-Pfad der Discovery, weil der Client den Tier-1-Envelope nicht wie erwartet ausgibt.

## 2. Geänderte Dateien (exklusiver Scope, 2 von 2 genutzt)

| Datei | Art | Umfang |
|---|---|---|
| `pilots/api-anything/smoke.mjs` | modified | `git diff --stat`: 96 insertions, 33 deletions (104 Zeilen final) |
| `.mece/repair-mt003-f09.md` | new | dieser Report |

Andere Dateien wurden **nicht** angefasst (verifiziert: `git status --porcelain pilots/api-anything/ .mece/` → nur `M pilots/api-anything/smoke.mjs` + fremde, bereits vorhandene untracked `cell-mt002.md`/`cell-mt003.md`).

## 3. Diff-Zusammenfassung

| Zeile (neu) | Inhalt |
|---|---|
| 1 | `import { resolve } from 'node:path'` (für `isMainModule`) |
| 6 | `export const DEFAULT_QUERY = 'creator video clipping workflow'` — alte Default-Query als benannte Konstante extrahiert (Wert unverändert) |
| 7-9 | Flag-Konstanten `--worker`, `--cursor`, `--` |
| 11-29 | JSDoc-Vertrag von `parseClientArgs` (Signatur, Semantik, Issuer-Form) |
| **30-55** | **`export function parseClientArgs(args = [])`** — pure Funktion, keine Seiteneffekte, keine I/O |
| 57-60 | `isMainModule()` — identisches Muster wie `server.mjs:110-113` (`process.argv[1]` realpath-Vergleich) |
| 62-102 | `main()` — bisheriger Top-Level-Body unverändert hineinverschoben (networkEnv-Bau, `Client`, `StdioClientTransport`, Timeouts 10s/5s/30s, Fehlertexte, Pretty-Print, `process.exitCode = 1`, `await client.close()`) |
| 63 | `const { query, cursor, worker } = parseClientArgs(process.argv.slice(2));` |
| **82** | `arguments: { query, ...(cursor ? { cursor } : {}) }` (vorher: nur `{ query: process.argv[2] ?? default }`) |
| **87** | `if (worker)` (vorher: `if (process.argv[3] === '--worker')`) |
| 104 | `if (isMainModule()) await main();` — Import baut **keine** Verbindung auf |

**Signatur-Entscheidung (dokumentiert):** `parseClientArgs(args)` nimmt die **argv-Tail**, d. h. `process.argv.slice(2)`; `args[0] === process.argv[2]`. Der Hauptpfad übergibt exakt `process.argv.slice(2)`. Grund: so sind die vom Parent vorgegebenen Testfälle `['--','--help','--worker']` / `['creator video clipping workflow']` 1:1 aufrufbar, ohne `process.argv[1]`-Stub.

**Parsing-Vertrag (implementiert):**
1. `--`-Separatoren werden **überall** übersprungen und **niemals** als Query verwendet (Härtung: verhindert, dass der F-09-Fehler in anderer Token-Reihenfolge zurückkehrt).
2. `--worker` wird überall als Flag erkannt (kein Positionsargument), `worker: boolean`.
3. `--cursor <wert>` schluckt das nächste Argument → `cursor`; fehlt der Wert (Flag am Ende) → `cursor: undefined`.
4. Erstes verbleibendes Positionsargument = `query`; weitere Positionsargumente werden ignoriert (Altverhalten: es wurde nur `argv[2]` gelesen).
5. Kein Positionsargument → `DEFAULT_QUERY` (`'creator video clipping workflow'`), Altverhalten erhalten.
6. Rückgabe `{ query, cursor, worker }` (Own-Properties `cursor: undefined` eingeschlossen).

**Altverhalten-Kompatibilität (CLI):** `node smoke.mjs 'q' --worker` funktioniert weiterhin (`worker` jetzt ortsunabhängig statt hart `argv[3]`); Default-Query, Timeouts, Tool-List-Check, Fehlertexte und Output-Formatierung (Worker = kompakt, sonst `null, 2`) sind byte-gleich.

## 4. Verifikation — echte Kommandos, Exit Codes, Zahlen

Alle Kommandos im Repo-Root `/home/kaishinglo/ugc-affiliate-creator-clipping-os`, keine Live-Netzwerkaufrufe.

### a) Syntax
```
node --check pilots/api-anything/smoke.mjs
EXIT_CHECK=0
```

### c) Lint (nur geänderte Datei)
```
node node_modules/eslint/bin/eslint.js pilots/api-anything/smoke.mjs
EXIT_ESLINT=0        # keine Ausgabe = 0 Findings
```
Ehrlichkeitsprüfung, ob die Repo-Config `.mjs` überhaupt abdeckt:
```
node node_modules/eslint/bin/eslint.js --print-config pilots/api-anything/smoke.mjs
→ rules_enabled=23, parser=typescript-eslint/parser@8.72.1
```
→ Die Datei **ist** vom Flat-Config (`eslint.config.js`, Top-Level-Block ohne `files`-Restriktion) erfasst; die 23 Regeln sind aktiv, es ist **kein** „ignored file“-No-op. Exit 0 ist ein echter Lint-PASS. Keine `eslint-disable`-Kommentare hinzugefügt.

### b) Offline-Unitprobe `parseClientArgs` (inline Node, kein Server, kein Netz)
Probe-Skript: `/tmp/opencode/f09-probe.mjs` (temporär, außerhalb des Repos), Aufruf:
```
node /tmp/opencode/f09-probe.mjs
EXIT_PROBE=0        # CASES=14 FAILURES=0
```
Import aus dem Repo: `import { parseClientArgs, DEFAULT_QUERY } from '/home/kaishinglo/ugc-affiliate-creator-clipping-os/pilots/api-anything/smoke.mjs'`, Vergleich je Fall mit `assert.deepStrictEqual` (tiefe Gleichheit inkl. `cursor: undefined`), Fehlschlag → Exit ≠ 0.

| # | Argumentliste (argv-Tail) | Erwartet | Ergebnis |
|---|---|---|---|
| 1 | `['--','--help','--worker']` | `{query:'--help', cursor:undefined, worker:true}` | PASS |
| 2 | `['--','search','--cursor','abc123','--worker']` | `{query:'search', cursor:'abc123', worker:true}` | PASS |
| 3 | `['creator video clipping workflow']` (Altvertrag ohne `--`) | `{query:'creator video clipping workflow', cursor:undefined, worker:false}` | PASS |
| 4 | `[]` | `{query:'creator video clipping workflow', cursor:undefined, worker:false}` | PASS |
| 5 | `['--worker']` (nur Flags) | `{query:'creator video clipping workflow', cursor:undefined, worker:true}` | PASS |
| 6 | `['--']` | `{query:'creator video clipping workflow', cursor:undefined, worker:false}` | PASS |
| 7 | `['query','--worker']` (Legacy `argv[3]`) | `{query:'query', cursor:undefined, worker:true}` | PASS |
| 8 | `['--','q','--cursor']` (`--cursor` ohne Wert) | `{query:'q', cursor:undefined, worker:false}` | PASS |
| 9 | `['--cursor','c1','fifa clips']` | `{query:'fifa clips', cursor:'c1', worker:false}` | PASS |
| 10 | `['--worker','--','viral edits']` | `{query:'viral edits', cursor:undefined, worker:true}` | PASS |
| 11 | `['first','second']` (2. Positional ignoriert) | `{query:'first', cursor:undefined, worker:false}` | PASS |
| 12 | `['--','--','x']` (doppelter Separator) | `{query:'x', cursor:undefined, worker:false}` | PASS |
| 13 | `['--cursor','c9']` (nur Flag + Wert) | `{query:'creator video clipping workflow', cursor:'c9', worker:false}` | PASS |
| 14 | Regressions-Invariante: `parseClientArgs(['--','--worker']).query !== '--'` | Separator darf nie Query werden | PASS |

`DEFAULT_QUERY=creator video clipping workflow` ebenfalls assertiert.

**Zwischenbefund (transparent):** Der erste Probelauf war `FAILURES=2` — beide Fehlschläge waren **fehlerhafte Erwartungen im Probe-Skript**, nicht im Produktcode:
- Fall 5 war zunächst mit `worker:false` erwartet (falsch: `--worker` ist gesetzt).
- Fall 10 (`['--worker','--','viral edits']`) deckte eine echte Schwäche auf: ein `--`, das nicht an Position 0 steht, wurde als Query-Kandidat akzeptiert → `query:'--'`, also genau die F-09-Symptomatik in anderer Reihenfolge. Die Implementierung wurde daraufhin auf „Separator überall überspringen“ gehärtet (Zeile 38), danach 14/14 PASS. Beide Änderungen sind oben im Diff dokumentiert.

### Import-Seiteneffekt-Freiheit (Guard aus Aufgabe 3)
```
start…/node --input-type=module -e "const m = await import('./pilots/api-anything/smoke.mjs'); …"
STDOUT=IMPORT_OK exports=DEFAULT_QUERY,parseClientArgs
EXIT_IMPORT=0
STDERR_BYTES=0
ELAPSED_MS=4060
```
→ Import liefert nur die Exports, **kein** `Client.connect`, **kein** Child-Prozess, **keine** MCP-Fehlermeldung, keine Ausgabe. (4 s = reine Kaltlade-Zeit der MCP-SDK-Module.) Der `isMainModule`-Guard greift also.

### d) Bewusst NICHT ausgeführt
- `node node_modules/vitest/vitest.mjs run tests/discovery.test.ts` — übersprungen (Issuer `src/discovery.ts` unverändert; Parent fährt die Gates).
- Vollläufe (`npm run check`, `npm test`, `npm run build`/`typecheck`) — nicht in diesem Scope (nur `.mjs` geändert, `tsc` sieht die Datei nicht).

## 5. Findings

1. **F-09 behoben:** `--`-Vertrag des Issuers wird jetzt korrekt geparst; `--worker` ortsunabhängig; `--cursor <wert>` wird als `cursor` an `youtube_search` weitergegeben (Server akzeptiert es als Tier-1-No-op).
2. **Zusatz-Härtung:** `--` kann in keiner Token-Position mehr zur Query werden (Regressions-Invariante Fall 14).
3. `parseClientArgs` ist pure/offline testbar; der Netzwerk-/Transportpfad ist hinter `isMainModule()` isoliert.
4. Keine Verhaltensänderung an Timeouts, Tool-Listen-Check, Fehlerklassen/-texten, Exit-Code-Semantik oder Output-Formatierung.

## 6. Restrisiken (bewusst offen, für Parent)

| ID | Risiko | Status |
|---|---|---|
| **R1** | Issuer ruft den Client als `execFile` mit `shell:false`; argv-Übergabe ist damit nicht shell-interpretierbar. Trotzdem: `src/discovery.ts` übergibt die Query als argv-String ohne Längen-/Zeichensanierung an den Client; der Server validiert (`query: trim().min(1).max(200)`), d. h. Ablehnung erfolgt erst serverseitig. | **nicht geändert** (außerhalb Scope), dokumentiert |
| **R2** | `cursor` wird vom Tier-1-Server als No-op akzeptiert (Capability-Parität). Ein echtes Cursor-Refine/Pagination existiert für `/results` nicht → `cursor` ist derzeit wirkungslos. | **nicht geändert** (außerhalb Scope), dokumentiert |
| R3 | Die Query wird nicht lokal gegen `max(200)` vorgeprüft; zu lange Queries laufen in einen Server-Validierungsfehler (`isError`) statt in einen frühen Client-Fehler. Altverhalten. | dokumentiert |
| R4 | `--cursor` schluckt das Folgeargument wörtlich (Vertrag). Für `['--cursor','--worker']` würde `cursor='--worker'` und `worker=false` resultieren. Der Issuer sendet dieses Muster nie (`--cursor` nur zusammen mit Wert, `--worker` danach). | dokumentiert, Edge-Case |

## 7. E2E-Lücke / was für echten End-to-End-Beweis fehlt

**Es wurde KEIN Live-E2E gegen `pilots/api-anything/server.mjs` gefahren.** Grund: Netzwerkverbot in dieser Zelle — der Server würde live `https://www.youtube.com/results` fetchen (`createYouTubeFetch`, Tier-1-Pfad). Ein Aufruf von `node pilots/api-anything/smoke.mjs …` wurde daher **bewusst unterlassen**, auch mit `--worker`.

Was für den vollständigen Beweis der Kette `discovery.ts → smoke.mjs → server.mjs → MCP` noch fehlt:
1. **Echter E2E-Lauf** `node pilots/api-anything/smoke.mjs -- 'search' --worker` in einer Umgebung mit erlaubtem Netzwerkzugriff (oder einem freigegebenen YouTube-Mock/Proxy), Exit 0 und ein JSON-Objekt mit `ok:true, tier:1, candidates[]` auf stdout — das wäre der Beweis, dass der Worker-Pfad jetzt tatsächlich greift.
2. **Issuer-Integration:** `tests/discovery.test.ts` bzw. ein Integrationstest mit `DISCOVERY_MCP_CLIENT`-gesetztem Pfad (nicht-`server`-Zweig, `src/discovery.ts:355-364`), um die argv-Übergabe aus Sicht des Aufrufers zu verifizieren.
3. **Negativtest:** Query `'--help'` über den Issuer → muss als Suchbegriff ankommen, nicht als Client-Flag (in der Offline-Probe rein funktional belegt: Fall 1, aber ohne Transport).

## 8. Compliance

- ✅ Nur zugewiesener Write-Scope (2 Dateien); kein `src/**`, `tests/**`, `public/**`, State-JSON, fremde `.mece/cell-*.md`.
- ✅ Keine Commits/Push/Deploy, kein `git add`/`stash`/`reset`/`clean`/`checkout`.
- ✅ Dirty WIP auf `feature/dashboard-pixel-perfect-reference` @ `5e8f8a4` erhalten (nur additive Änderung an einer Datei).
- ✅ Keine Live-Netzwerkaufrufe, keine Downloads/Installationen, keine kostenpflichtigen Aufrufe, keine Secrets gelesen/ausgegeben.
- ✅ Bestehende Tests nicht abgeschwächt (keine Testdatei berührt).
- ✅ Keine erfundenen Zahlen: alle Exit Codes / Zählungen in Abschnitt 4 stammen aus den oben gezeigten Läufen.
