# MT-003 — Zelle B: F-09 + F-10 Security Reproof (P0 / B03-SYSTEM-SECURITY-REPROOF)

- Task-ID: MT-003 (Zelle B) | Phase: P0 / B03-SYSTEM-SECURITY-REPROOF | Parent: build-agents
- Datum: 2026-12-10 | Worktree: `feature/dashboard-pixel-perfect-reference @5e8f8a4` (pre-existing dirty WIP erhalten, unverändert)
- Modus: READ-ONLY Code/DB-Check. Einziger Write: diese Datei (`.mece/cell-mt003.md`). Keine src/tests/public-Änderungen, keine Migrationen, keine direkten DB-Schreib-SQLs, keine Commits/Push/Deploy, keine Downloads, keine Secrets ausgegeben.
- Ausgangslage: `docs/completion/master-a-t/evidence/MT-003-F01-F10-reproof.md` Z.43 (F-09 "keine offensichtliche -- Guard via quick grep") und Z.44 (F-10 "nicht re-proven, kein DB-Query"). Beide Aussagen wurden gezielt nachgeprüft.

## Status je Finding

| ID | Status | Kernaussage |
|---|---|---|
| F-09 | **PARTIAL** | `--`-Guard issuer-seitig codebasiert + testbelegt VERIFIED_LOCAL; Parser-Vertrag des gebündelten Legacy-Clients `pilots/api-anything/smoke.mjs` widerspricht dem `--`-Vertrag (funktionaler Defekt, fail-sicher) => E2E-Kompatibilität UNBEWIESEN. Kein bestätigter Flag-Injection-Exploit. |
| F-10 | **VERIFIED_LOCAL** | Effektive lokale DB-Rolle gemessen: `ugc_os_app`, `rolsuper=false`, `rolbypassrls=false` + RLS-Laufzeittest PASS. NICHT prod-bewiesen (kein Prod-Zugriff, per Design); CI-Provisioning deckungsgleich statisch belegt. |

---

## F-09 — Legacy-Discovery `--`-Guard

### (a) Existiert ein `--`-Guard / Argument-Sanitizing? — JA (issuer-seitig), VERIFIED mit Test

- `src/discovery.ts:24` — `querySchema = z.string().trim().min(1).max(200).refine((query) => !query.includes('\0'))`. Kein Leading-Dash-Verbot (bewusst: Schutz erfolgt über `--`, nicht über Ablehnung).
- `src/discovery.ts:25` — `discoveryInput` nutzt `querySchema`; `src/discovery.ts:26-30` — `discoveryScheduleInput` ebenso (plus `intervalMinutes` 15..10080).
- `src/index.ts:2887` — Route `POST /api/discovery/searches` validiert mit `discoveryInput.safeParse(req.body)` => bei Fehler 400 `INVALID_INPUT` (`src/index.ts:2888`); `src/index.ts:2905` — Route `POST /api/discovery/schedules` analog mit `discoveryScheduleInput`. Beide Routen zusätzlich `requireAuthWorkspace` + `requireOperatorRole` (`src/index.ts:2883-2884`, `2901-2902`).
- `src/discovery.ts:276` — `executeDiscovery` re-validiert das Job-Payload erneut (`querySchema`; `cursor` String min1/max512 optional) => auch manipulierte Job-Payloads durchlaufen dieselbe Schranke.
- `src/discovery.ts:355-358` — **der Guard selbst**:
  ```ts
  // `--` makes the query positional for CLIs that parse options; a query
  // like `--help` must never be interpreted as a client flag.
  const args = [client!, '--', query.data.query];
  if (query.data.cursor) args.push('--cursor', query.data.cursor);
  args.push('--worker');
  ```
- `src/discovery.ts:45` — `runClient = promisify(execFile)`; Ausführung `src/discovery.ts:361-364` über `runClient(isolated.command, isolated.args, {timeout: 38_000, maxBuffer: 128*1024, env})`. Kein Shell-String, argv-Array; Node-Default `shell:false` greift (explizit gesetzt ist es hier nicht — siehe Restrisiko R1). Zusätzlich `src/mcp-resource-limits.ts:11` injiziert im `required`-Modus ein eigenes `--` vor command+args des Limiters (argv-seitig).
- MCP-Pfad (bevorzugt, s.u.): Query geht gar nicht als CLI-Argument raus, sondern als JSON-RPC-Argument `{ query }` bzw. `{ query, cursor }` (`src/discovery.ts:164`, `src/mcp-client.ts:173-175`); Spawn argv-Array ohne Shell (`src/mcp-client.ts:82-85`); Capability kommt server-seitig registriert, nicht agent-geliefert (`src/mcp-registry.ts:11-18`: `command: process.execPath, args: [path]`, Pfad absolut + `\0`-frei, `src/mcp-registry.ts:17`).
- Die frühere Evidence-Aussage "keine offensichtliche -- Guard via quick grep" (`MT-003-F01-F10-reproof.md:43`) ist damit als False Negative der damaligen Quick-Grep widerlegt: gezielte Suche nach `'--'`/`"--"` findet `src/discovery.ts:356-357` eindeutig.

### (b) Legacy-Pfad (`runClient`/`execFile`) noch aktiv? — JA, konditional

- `src/discovery.ts:94-98` — `discoveryClientPath()`: Legacy-One-Shot-Client aus Env `DISCOVERY_MCP_CLIENT`, nur absolut akzeptiert; Kommentar: "still supported for existing deployments".
- `src/discovery.ts:88-92` — `discoveryServerPath()` analog für `DISCOVERY_MCP_SERVER`.
- `src/discovery.ts:100-102` — `discoveryEnabled()`: aktiv, wenn Server ODER Client gesetzt ist.
- `src/discovery.ts:352-370` — `if (server) { searchViaMcp(...) } else { ...legacy execFile mit '--'... }`. Server gewinnt; Legacy läuft nur, wenn kein Server konfiguriert ist.
- `pilots/api-anything/README.md:44-46` — "The legacy `DISCOVERY_MCP_CLIENT` variable ... is still accepted for one-shot client deployments; when both are set, `DISCOVERY_MCP_SERVER` wins." Konsistent: `docs/configuration/ENV_REFERENCE.md:89` — "Nur wirksam ohne SERVER".

### (c) Testabdeckung + Ausführung

- `tests/discovery.test.ts:20-34` — Fake-Legacy-Client loggt argv nach `legacy-argv.log` und antwortet `{ok:false,class:'blocked'}` wenn `args[0] !== '--'` (Z.24-25).
- `tests/discovery.test.ts:43` — `enqueueDiscovery(workspaceId, { query: '--help' })`.
- `tests/discovery.test.ts:48-53` — Erwartet exakt `['--','search','--worker']` und `['--','--help','--worker']` sowie Candidate `{externalId:'flagpos1234', title:'--help'}`; Z.49: jedes Legacy-Call muss mit `'--'` beginnen. Das ist ein direkter, bissiger Guard-Test auf Issuer-Seite.
- **Ausgeführt (diese Zelle):**
  ```
  node node_modules/vitest/vitest.mjs run tests/discovery.test.ts tests/discovery-cursor-retry.test.ts tests/discovery-headers.test.ts tests/discovery-mcp-schedules.test.ts
  => Test Files 4 passed (4), Tests 9 passed (9), Duration 37.93s, Exit 0
  ```
  (Vitest-Header wie ausgegeben: `RUN v5.0.5`.)

### Parser-seitiger Widerspruch (Grund für PARTIAL statt VERIFIED_LOCAL)

- Der im Repo gebündelte Legacy-Client `pilots/api-anything/smoke.mjs` parst **keine** Optionen: Query ist stur `process.argv[2]` (`smoke.mjs:22`), Worker-Modus wird über `process.argv[3] === '--worker'` erkannt (`smoke.mjs:27`). Er honoriert weder `'--'` als Separator noch `'--cursor'`.
- Mit `discovery.ts:357-359` ergibt sich für den gebündelten Client argv = `[node, smoke.mjs, '--', <query>, ..., '--worker']` => `smoke.mjs` sucht nach dem Literal `'--'` statt nach der Query, und der Worker-Check (`argv[3] === '--worker'`) triggert nie. Ausgabe bleibt parsebares JSON (Pretty-Print, `smoke.mjs:34`), d.h. fail-sicher aber funktional falsch.
- Sicherheitsseitig: `smoke.mjs` hat keinen Option-Parser, also ist eine Query wie `--help` dort ebenfalls kein Flag — die Flag-Injection-Fläche ist in beiden Welten (echter Option-Parser-Client: durch `'--'` geschützt; gebündelter Client: kein Parser) nicht ausnutzbar belegt. Unbewiesen bleibt nur der E2E-Vertrag gegen einen Legacy-Client, der `'--'` tatsächlich als Separator honoriert (ein solcher Client liegt nicht im Repo vor; der Test-Fake in `tests/discovery.test.ts:24` simuliert ihn).

### Urteil F-09: PARTIAL
- (a) Guard existiert issuer-seitig: **VERIFIED** (`src/discovery.ts:24,355-358` + `tests/discovery.test.ts:43-53` + Testlauf PASS).
- (b) Legacy-Pfad aktiv: **VERIFIED konditional** (`src/discovery.ts:94-102,352`; nur ohne `DISCOVERY_MCP_SERVER`).
- (c) Parser-E2E gegen echten/begündelten Legacy-Client: **UNBEWIESEN/WIDERSPROCHEN** (`pilots/api-anything/smoke.mjs:22,27` honoriert `'--'`/`'--cursor'` nicht). Kein src-Fix in dieser Zelle (Scope); als Finding an Parent übergeben.

---

## F-10 — Non-Superuser-Rolle `ugc_os_app`, RLS ohne BYPASSRLS

### Laufzeit-Probe (lokal, SELECT-only, diese Zelle)

Ausgeführt (inline Node, `dotenv/config` liest `.env`; die URL wurde **nicht** ausgegeben oder geloggt; Fehlerpfad loggt nur `errorName`/`code`):

```
node --input-type=module -e "<import dotenv/config; PrismaClient via PrismaPg({connectionString: process.env.DATABASE_URL}); prisma.$queryRawUnsafe(\"select current_user::text as current_user, (select rolsuper from pg_roles where rolname = current_user) as rolsuper, (select rolbypassrls from pg_roles where rolname = current_user) as rolbypassrls\")>"
=> DATABASE_URL_present=true
=> DB_PROBE_OK [{"current_user":"ugc_os_app","rolsuper":false,"rolbypassrls":false}]
=> Exit 0
```

- Effektive Verbindungsrolle der App in dieser lokalen Umgebung ist also **`ugc_os_app` ohne Superuser- und ohne BYPASSRLS-Attribut**. Das widerspricht der allgemeinen Warnung in `AGENTS.md` (lokaler Superuser `u0_a304` möglich): hier wurde der Ist-Wert gemessen statt angenommen — die lokale `.env` zeigt bereits auf `ugc_os_app`. Andere lokale Setups können abweichen (Restrisiko).
- Dieselbe SELECT-Logik liegt als statisches Audit-Skript in `scripts/k1-rls-audit.mjs:23-25` vor; dieses Skript wurde **nicht** ausgeführt, weil es einen Evidence-Write nach `docs/testing/evidence/phase-k/rls-audit.json` (`scripts/k1-rls-audit.mjs:44-45`) außerhalb dieses Write-Scopes auslösen würde.

### RLS-Gegenprobe (Laufzeit, Bestandstest)

- Gelesen: `tests/workspace-isolation.test.ts:60-65` — "RLS blocks direct query under wrong workspace context": `withWorkspaceTransaction(workspaceB, tx => tx.item.findMany({where:{title:itemTitle}}))` erwartet `rows.length === 0`. Unter Superuser/BYPASSRLS wäre diese Assertion falsch-grün bzw. rot; unter der gemessenen Rolle ist sie aussagekräftig.
- **Ausgeführt (diese Zelle):**
  ```
  node node_modules/vitest/vitest.mjs run tests/workspace-isolation.test.ts
  => Test Files 1 passed (1), Tests 5 passed (5), Duration 19.99s, Exit 0
  ```
  (inkl. Owner-Lesen, 403 für Non-Member, keine fremden Items, ungültige Workspace-ID — Log-Zeilen der App im Testlauf).
- Ehrliche Einordnung: Der Test beweist RLS-Durchsetzung für die dort genutzte `Item`-Tabelle unter Workspace-Kontext `lib/db.ts:25-29` (`set_config('app.current_workspace_id', ...)`). Er ist ein Verhaltens-Beweis, kein Vollscan aller Tabellen.

### Statische Code-/Schema-Evidence (nur Code, kein Runtime-Proof für Prod)

- `.github/workflows/ci.yml:55` — `CREATE USER ugc_os_app WITH PASSWORD '...' NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE;`; `ci.yml:29` — CI-`DATABASE_URL` nutzt User `ugc_os_app`. Identisch gespiegelt in `.github/workflows/owner-cockpit-acceptance.yml:61-62,35`.
- `scripts/qa-full.mjs:32` — `QA_ROLE = 'ugc_os_app'`; `scripts/qa-full.mjs:228` — `CREATE ROLE ... NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS` (ephemere QA-PostgreSQL-Instanz).
- Migrationen: 31 Dateien unter `prisma/migrations/` enthalten `FORCE ROW LEVEL SECURITY` (40 Grep-Treffer inkl. loop-basierter `EXECUTE format(...)`-Migrationen, z.B. `prisma/migrations/20261126010000_api_integration_center/migration.sql:87-88`). Beispiele: `prisma/migrations/20261124000000_discovery_schedules/migration.sql:17-18`, `prisma/migrations/20261109000000_discovery_candidates/migration.sql:16-17`, `prisma/migrations/20261101000000_phase20_job_workspace_rls/migration.sql:3-4`.
- Hinweis ohne Wertung als Prod-Beweis: `scripts/verify-phase-h-db.mjs:47` / `scripts/verify-phase-i-db.mjs:47` nutzen `initdb -U ugc_os_app` für wegwerfbare lokale Cluster (dort ist der Name cluster-lokal Superuser) — anderer Kontext als App-/CI-Rolle, daher nicht als Gegenbeweis gewertet.

### Urteil F-10: VERIFIED_LOCAL
- Lokal gemessen (`current_user=ugc_os_app`, `rolsuper=false`, `rolbypassrls=false`, Exit 0) + RLS-Verhaltenstest PASS (5/5, Exit 0) + deckungsgleiche CI-/QA-Provisionierung statisch belegt.
- **Nicht** bewiesen: die Rolle der Produktions-DB (kein Zugriff auf Prod, per Design/Scope) und jede Umgebung, deren `DATABASE_URL` nicht auf `ugc_os_app` zeigt. F-10 ist damit lokal/CI-bewiesen, prod-seitig offen.

---

## Exakte Kommandos, Exit Codes, Zahlen (diese Zelle)

| # | Kommando (Kern) | Exit | Ergebnis |
|---|---|---|---|
| 1 | `git status --short; git branch --show-current; git rev-parse --short HEAD` | 0 | Branch `feature/dashboard-pixel-perfect-reference`, HEAD `5e8f8a4`, pre-existing dirty WIP (unverändert belassen) |
| 2 | `grep`/`read`-Inspektionen: `src/discovery.ts`, `src/mcp-client.ts`, `src/mcp-registry.ts`, `src/mcp-resource-limits.ts`, `src/index.ts:2882-2956`, `tests/discovery.test.ts`, `tests/workspace-isolation.test.ts`, `pilots/api-anything/smoke.mjs`, `lib/db.ts`, `scripts/k1-rls-audit.mjs`, `scripts/qa-full.mjs:220-244`, CI-Workflows, `prisma/migrations` (Grep `FORCE ROW LEVEL SECURITY`: 31 Dateien / 40 Treffer) | 0 | Zeilenreferenzen wie oben |
| 3 | DB-SELECT-Probe (inline Node + Prisma `$queryRawUnsafe`, nur die 3 Rollen-SELECTs; keine URL ausgegeben) | 0 | `DATABASE_URL_present=true`; `current_user=ugc_os_app, rolsuper=false, rolbypassrls=false` |
| 4 | `node node_modules/vitest/vitest.mjs run tests/discovery.test.ts tests/discovery-cursor-retry.test.ts tests/discovery-headers.test.ts tests/discovery-mcp-schedules.test.ts` | 0 | **4 Test Files passed, 9 Tests passed**, 37.93s |
| 5 | `node node_modules/vitest/vitest.mjs run tests/workspace-isolation.test.ts` | 0 | **1 Test File passed, 5 Tests passed**, 19.99s |
| 6 | `scripts/k1-rls-audit.mjs` | — | **NICHT ausgeführt**: schreibt Evidence-Datei (Write-Scope-Verstoß); Logik statisch gelesen (`scripts/k1-rls-audit.mjs:23-25`) |

Keine erfundenen Zahlen: alle Zählungen stammen aus den oben gelisteten Läufen/Greps dieser Zelle.

## Nebenwirkungen / Ehrlichkeit zu DB-Writes

- Diese Zelle hat **keine** direkten DB-Schreib-SQLs abgesetzt (F-10-Probe: ausschließlich die drei erlaubten SELECTs).
- Die ausdrücklich angeordneten Bestandstests erzeugen projektinterne Fixture-Daten in der lokalen Dev-DB: `tests/discovery.test.ts:67` räumt seine Workspaces per `deleteMany` wieder ab; `tests/workspace-isolation.test.ts` erzeugt Signup-User/Workspaces/Item und löscht sie in `afterAll` (`tests/workspace-isolation.test.ts:33-36`) **nicht** — diese Testzeilen verbleiben in der lokalen DB. Keine Repo-Dateien dadurch verändert.

## Findings (kein Fix in dieser Zelle)

1. **F-09 Parser-Vertrag inkonsistent (funktional, fail-sicher):** Issuer sendet `[client, '--', query, ...]` (`src/discovery.ts:357`), gebündelter Client `pilots/api-anything/smoke.mjs:22,27` erwartet Query an `argv[2]` und `--worker` an `argv[3]`. Mit gebündeltem Client wird die Suche auf den Literal `'--'` degradiert. Kein Sicherheits-Exploit belegt; Evergreen-Restrisiko ist ein externer Legacy-Client mit abweichendem Parser.
2. Keine bestätigte F-09-Flag-Injection und kein F-10-Rollenbefund lokal.

## Restrisiken

- **R1 (Härtungs-Nit):** `src/discovery.ts:363` und `src/mcp-client.ts:82-85` setzen kein explizites `shell:false` (Node-Default ist `false`); andere Stellen setzen es explizit (`src/video/clipping.ts:241`, `src/transcription.ts:258`). Funktional aktuell sicher, aber Default-abhängig.
- **R2 (Cursor-Token):** `src/discovery.ts:358` hängt `'--cursor', cursor` und `'--worker'` hinter das positionale Query-Argument; Cursor-Schema `src/discovery.ts:276` hat kein `\0`-Refine/Leading-Dash-Verbot (Wert stammt aus Provider-Response `src/discovery.ts:42` bzw. DB-Cursor, nicht direkt aus User-Input). Bei einem naiven Flag-Parser-Client Restrisiko der Argument-Verwechslung; kein Exploit belegt. Alles hinter `'--'` ist zudem parser-abhängig positional.
- **R3 (F-10 Prod):** Produktions-Rolle/Provisioning ist unbelegt (kein Prod-Zugriff in diesem Scope). FORCE-RLS-Migrationen schützen nur, wenn sie migriert sind **und** die App-Rolle weder Superuser noch BYPASSRLS ist (lokal/CI erfüllt, Prod offen).
- **R4 (F-10 lokal):** Aussage gilt für die gemessene `.env`-Konfiguration dieser Umgebung; ein lokales Setup als Superuser (z.B. `u0_a304`, vgl. `AGENTS.md`) würde den RLS-Test lokal nicht-aussagekräftig/rot machen — CI-Semantik bleibt Referenz.

## Empfohlener nächster Schritt (Parent/build-agents entscheidet)

1. MT-003-Acceptance "Each F-01..F-10 has current evidence or explicit gap" ist für F-09+F-10 erfüllt: F-09 = PARTIAL (issuer-seitig VERIFIED_LOCAL, Parser-E2E explizit offen), F-10 = VERIFIED_LOCAL (prod explizit offen). STATE/Controller-Update obliegt dem Parent (diese Zelle editiert `UGC_OS_MASTER_EXECUTION_STATE.json` nicht).
2. Separater Repair-Scope (nicht diese Zelle): `pilots/api-anything/smoke.mjs` an den `'--'`-Vertrag anpassen (optionales `'--'` überspringen, `--cursor` unterstützen) **oder** `'--'`-Emission auf einen dokumentierten Legacy-Vertrag zurückführen; optional explizites `shell:false` in `src/discovery.ts`/`src/mcp-client.ts` und `\0`-Refine für Cursor nachziehen. Danach Legacy-E2E-Lauf mit `--help`-Query gegen den echten Client als Abschluss-Evidence für F-09.
3. F-10-Prod-Nachweis nur nach separater Owner-Freigabe in sicherer Umgebung (dieselben drei SELECTs gegen die Prod-Rolle, keine Secrets ausgeben) nachholen.
