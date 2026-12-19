# Phase 2 + Phase 4 — Runtime Security & Durable Production Engine Review

**Reviewer:** independent-review (MECE Cell P2P4)
**Review-Typ:** READ-ONLY. Keine Src-/Test-Änderung. Keine Commits.
**Datum:** 2026-12-16

## 0. Scope, Stand, Reproduzierbarkeit

| Feld | Wert |
|---|---|
| Worktree | `/tmp/opencode/hf-prod-engine` |
| Branch | `feature/hf-production-engine` |
| HEAD (Start der Review) | `b3954136e95a362841eaf3d4da9c629b50f21281` — *HF-02.2: add cgroup-v2 resource governance skeleton (fail-closed)* |
| HEAD (Ende der Review) | `b3954136e95a362841eaf3d4da9c629b50f21281` (unverändert) |
| Uncommitted (writer work in progress) | `src/hyperframes-render.ts`, `src/jobs.ts`, `tests/hyperframes-runtime.test.ts`, `tests/jobs.test.ts` (+110/−12) |
| CI-Referenz | `gh pr checks 164` @ `b395413`: `check` pass (6m2s), `historical-upgrade-fixture` pass, `monitoring` pass |
| CI für Dirty-Stand | **KEINE.** Die lokalen Änderungen sind nicht gepusht und damit durch keinen Gate-Lauf gedeckt. Alle Aussagen unten zum Dirty-Stand sind Code-Lesung, nicht CI-verifiziert. |
| Testlauf | **NOT_RUN.** Kein `node_modules` im Worktree (`ls -d node_modules` → nicht vorhanden). Kein Install, kein Symlink, kein `npm ci` durchgeführt (Auftragsgrenze). |
| **Dirty-Stand zum Review-ENDE** | **NICHT MEHR VORHANDEN.** Die vier geänderten Dateien sind im Worktree nicht mehr auffindbar; `HEAD` unverändert `b395413`, kein Commit, kein zusätzlicher Stash. Siehe Finding **E1**. Die Prüfmatrix unten bezieht sich auf den **Snapshot zum Review-Start** (Diff in Anhang A verbatim gesichert). |

Gelesen (vollständig): `src/hyperframes-render.ts`, `src/hyperframes-runtime.ts`, `src/hyperframes-sandbox.ts`, `src/hyperframes-resource-governance.ts`, `src/hyperframes-manifest.ts`, `src/hyperframes-contract.ts`, `src/hyperframes-freeonly-guard.ts` (Auszug), `src/jobs.ts` (1107 Z.), `src/engine.ts` (Auszüge 132–250, 320–370), `src/stop-gate.ts`, `prisma/schema.prisma` (Job, MediaReservation), Migrationen `20261101000000_phase20_job_workspace_rls`, `20261210000000_media_buffer_atomic_reservations`, `20261215180000_hyperframes_render_job_type`, `tests/hyperframes-resource-governance.test.ts`, `tests/hyperframes-runtime.test.ts`, `tests/hyperframes-sandbox.test.ts` (Auszug), `tests/jobs.test.ts`, `.github/workflows/ci.yml`, `docs/security/hyperframes/runtime-manifest.local-crostini.json`, `docs/security/hyperframes/gate-matrix.json`.

**Hinweis zur Prüfgrundlage:** Ein separates, repo-eingeschecktes „Phase-2/Phase-4-Checkliste"-Dokument existiert auf diesem Branch nicht (Suche nach „Phase 2"/„durable checklist" in `docs/`). Prüfgrundlage ist daher die im Auftrag übergebene 16-Punkte-Matrix; `gate-matrix.json` deckt nur die HF-01-Gates G1–G8 ab. Das ist selbst ein Traceability-Finding (siehe M13).

### Finding E1 (Prozess/Evidenz-Integrität, BLOCKER für die Abnahme des Dirty-Stands)

Zwischen Review-Start und Review-Ende ist der uncommittete Writer-Stand aus `/tmp/opencode/hf-prod-engine` **verschwunden**, ohne Spur im Git-Verlauf:

| Zeitpunkt | Beobachtung | Kommando |
|---|---|---|
| Start | 4 modifizierte Dateien (`src/hyperframes-render.ts`, `src/jobs.ts`, `tests/hyperframes-runtime.test.ts`, `tests/jobs.test.ts`), +110/−12 | `git status --short`, `git diff --stat` |
| Ende | nur noch untracked Doku/Skills-Dateien; **keine** tracked Änderung; `git diff --stat` leer | `git status --short`, `git diff --stat` |
| Beweis des Verlusts | `getBudgetDecision` ist wieder `allowed: true`; die Fence-Zeile `leaseExpiresAt = { gte: now }` existiert in `src/jobs.ts` nicht mehr | `grep -n RESOURCE_BUDGET_RESERVATION_UNAVAILABLE src/hyperframes-render.ts` → 0 Treffer; `grep -n "leaseExpiresAt = { gte: now }" src/jobs.ts` → 0 Treffer |
| Kein Commit | `HEAD` = `b395413` (unverändert), Reflog-Top = `b395413` | `git rev-parse HEAD`, `git reflog -3` |
| Kein Stash | kein Stash-Eintrag zum Branch `feature/hf-production-engine` | `git stash list` (11 Einträge, alle andere Branches) |

Verifiziert: die Änderungen liegen auch **nicht** in einem der anderen HyperFrames-Worktrees (`ugc-affiliate-creator-clipping-os-hf02` = `2ded581` → 0 Treffer; `hf03-hyperframes` = `2ded581` → 0 Treffer). `/tmp/opencode/hf-ci-fix` enthält zwar `src/hyperframes-render.ts`-Änderungen, basiert aber auf dem **älteren** `686fee4` (Branch `fix/hf-ci-type-errors`) und hat `allowed: true` — das ist **nicht** der P2P4-Stand.

**Bewertung:** Das verletzt die AGENTS.md-Regel „*Preserve all existing work. Do not discard uncommitted changes.*" und die Evidence-Pflicht („keine Tests oder Evidence fälschen"). Für die Abnahme bedeutet es konkret: **Der geprüfte Dirty-Stand ist nicht reproduzierbar und damit nicht abnehmbar** — unabhängig von seiner inhaltlichen Qualität. Ein „PASS" auf dieser Basis wäre nicht belegbar.

**Sofortmaßnahme (durch den Orchestrator, nicht durch diesen Reviewer):** Dirty-Stand aus Anhang A wiederherstellen **oder** bestätigen, dass er bewusst verworfen und neu erarbeitet wird; danach `npm run check` in CI auf dem committeten Stand. Der Reviewer hat gemäß Auftrag **keine** Src-Datei angefasst und **keine** Wiederherstellung vorgenommen.

---

### Evidenzklassen (durchgängig verwendet)

| Klasse | Bedeutung |
|---|---|
| **BELEGT** | Durch konkreten Code oder einen real ausgeführten Test/CI-Lauf belegbar. Code-Stelle zitiert. |
| **BELEGT(CI)** | Test existiert und lief im grünen CI-Lauf `b395413` — nicht lokal nachvollzogen (NOT_RUN). |
| **SIMULIERT** | Nur Fake-/Mock-/Fake-FS-Logik. **Darf nicht als reale Ressourcenisolation zitiert werden.** |
| **FEHLT** | Kein Code, kein Test, keine Evidenz. |

---

## 1. Executive Summary

Der Branch hat eine **gute, ehrlich fail-closed Grundhärtung** (Sandbox, Pfad-Containment, no-clobber, SHA256, manifest-/ffprobe-Gates, STOP/Kill, RLS, atomarer Claim via `FOR UPDATE SKIP LOCKED`, Idempotenz-Savepoint). Der Dirty-Stand verbessert die **Lease-Fencing-Integrität** substanziell (Expiry-Fence in `completeJob`/`failJob`, `extendMs`-Renewal, `FOR UPDATE`-Lease-Check) — das ist echter Fortschritt, kein Kosmetik-Diff.

**Phase 2 ist jedoch nicht abnehmbar.** Der Dirty-Stand macht den Renderpfad bewusst funktionsunfähig (`getBudgetDecision → allowed:false`). Das ist korrekt fail-closed, aber es bedeutet: es gibt **keine** persistente Budgetreservierung, **kein** enforce­tes cgroup-v2, **keine** OOM-Erkennung, **keine** Disk-Quoten und **keine** Output-Registrierung.

**Phase 4 ist nicht abnehmbar.** Ein Timeout-Bug macht Jobs zu permanent unclaimbaren Zombies (`RETRY_WAIT` mit `timeoutAt` in der Vergangenheit). Zusätzlich verschluckt der fenced-Complete den Fehlschlag still und meldet dem Engine/Audit „succeeded".

### Top-Blocker (vor jeder E2E-Probe)

| # | Blocker | Datei:Zeile |
|---|---|---|
| B1 | Budgetreservierung ist ein Hard-Stub → Render ist konstruktiv immer blockiert | `src/hyperframes-render.ts:121-124` |
| B2 | cgroup v2 ist **toter Code** — kein `src/`-Importeur; keine Enforcement-Kante | `src/hyperframes-resource-governance.ts:1-107` |
| B3 | `timeoutAt` wird beim Enqueue gesetzt und nie zurückgesetzt → Zombie-`RETRY_WAIT` | `src/jobs.ts:167-171`, `349-351`, `390-405` |
| B4 | Kein Asset-Registry-Eintrag und kein Success-Audit für Render-Output | `src/hyperframes-render.ts:139-145` |
| B5 | Fenced-Complete wird still verschluckt → falsches `succeeded` in Engine/Audit | `src/jobs.ts:488-491`, `src/hyperframes-render.ts:139-145` |
| B6 | `hyperframes`-Binary `MISSING_BLOCKED` → Renderpfad lokal unerreichbar (korrekt fail-closed) | `runtime-manifest.local-crostini.json` |
| **E1** | **Geprüfter Dirty-Stand zum Review-Ende verloren** (kein Commit, kein Stash) → nicht reproduzierbar, damit nicht abnehmbar | Finding E1 unten |

---

## 2. Prüfmatrix Phase 2 (Runtime Security)

### P2.1 — Persistente transaktionale Budgetreservierung

**Code-Stelle:** `src/hyperframes-render.ts:121-124`

```ts
getBudgetDecision: async () => ({
  allowed: false,
  reason: 'RESOURCE_BUDGET_RESERVATION_UNAVAILABLE',
}),
```

Gate-Wirkung: `src/hyperframes-runtime.ts:161` (Pre-Check) und `:128` (im Heartbeat-Intervall) → `BUDGET_BLOCKED`. Test: `tests/hyperframes-runtime.test.ts:116-129` (neu im Dirty-Stand) belegt `calls.length === 0`, also Block **vor** `spawn`.

**Zustand: FEHLT** (Reservierung) / **BELEGT** (fail-closed Block).

Was geprüft wurde und **nicht** existiert:
- Keine Reservierung in einer DB-Transaktion. Keine Job-Felder für Budget. Kein `AuditEvent` für Reserve/Settle/Release. `grep` nach `budget|reservation` in `src/hyperframes-*` → nur der Stub.
- Kein Settlement bei Erfolg, keine Freigabe bei Abbruch, keine Idempotenz über Retries.
- **Wiederverwendbarkeit bestehender Modelle auf diesem Branch:** `MediaReservation` + `MediaBufferQuota` + `reserve_media_buffer()` existieren (`prisma/migrations/20261210000000_media_buffer_atomic_reservations/migration.sql`). Sie sind ein gutes **Muster**, aber **nicht direkt nutzbar**: (a) Semantik = Upload-Bytes in einem globalen Ledger, nicht Compute-Zeit; (b) `CONSTRAINT "MediaReservation_status" CHECK ("status" = 'RESERVED')` erlaubt **keinen** `SETTLED`/`RELEASED`-Zustand; (c) die Migration enthält bewusst **keine** Release-Funktion („uncertain upload outcomes cannot silently free capacity"); (d) `REVOKE ALL ON FUNCTION reserve_media_buffer(...) FROM PUBLIC` **ohne** Rollen-Grant ⇒ die Funktion ist im Runtime faktisch nicht aufrufbar. Ein Blind-Wiederverwenden würde also eine zweite, ungenutzte Stub-Ebene erzeugen.
- `media-buffer-reservations` aus `src/video` — auf diesem Branch **nicht** als nutzbarer Helper für Render-Budget vorhanden/verdrahtet.

**Schwere: BLOCKER.** Phase 2 ist ohne echte Reservierung nicht abnehmbar; der Stub ist korrekt, aber er ist die Aussage „Feature nicht implementiert", nicht „Feature sicher".

**Exakte nächste Implementierungsänderung:**
1. Migration `render_budget_reservation`: Tabelle `RenderBudgetReservation(id, workspaceId, idempotencyKey, reservedCpuMs, reservedMemBytes, reservedDiskBytes, status IN ('RESERVED','SETTLED','RELEASED'), createdAt, updatedAt, settledAt)` mit `@@unique([workspaceId, idempotencyKey])`, `FORCE RLS` + Workspace-Policy, plus Security-Definer-Funktionen `reserve_render_budget` / `settle_render_budget` / `release_render_budget` (idempotent über `idempotencyKey = jobId + ':' + attemptNo`).
2. Reserve **in derselben Transaktion wie der Claim** (`src/jobs.ts:327-358` erweitern bzw. direkt nach `claimDueJobs` in `engine.ts:343`), damit kein Job ohne Reservierung läuft.
3. Settle in der `completeJob`-Transaktion (`src/jobs.ts:473-487`), Release in der terminalen `failJob`-Transaktion (`src/jobs.ts:552-561`), jeweils mit `WHERE idempotencyKey=...`.
4. `getBudgetDecision` (`src/hyperframes-render.ts:121`) auf den echten Ledger umstellen; Restunsicherheit „Reservierung verloren" → weiterhin `allowed:false`.
5. Tests: Reservierungs-Crash zwischen Reserve und Settle → Reconcile-Job; Doppel-Reserve bei Retry → gleiche Reservation-ID.

---

### P2.2 — cgroup v2: Detection vs. Enforcement

**Code-Stelle:** `src/hyperframes-resource-governance.ts` (107 Z., Commit `b395413`).

**Zustand: FEHLT (Enforcement) / SIMULIERT (Tests).** Entscheidender Befund:

```
grep -rn "resource-governance|detectCgroupV2|createJobCgroup|applyCgroupLimits|
          addPidToCgroup|readCgroupOomKillCount|killCgroup|cleanupCgroup" 
→ Treffer ausschließlich in src/hyperframes-resource-governance.ts selbst
  und in tests/hyperframes-resource-governance.test.ts
```

**Es gibt keinen einzigen Importeur in `src/`.** `src/hyperframes-runtime.ts`, `src/hyperframes-sandbox.ts` und `src/hyperframes-render.ts` importieren das Modul nicht. Damit gilt:

- Es werden **keine** echten cgroups angelegt. `createJobCgroup` (`:55-63`) wird nie aufgerufen.
- Es werden **keine** Limits geschrieben (`memory.max`/`cpu.max`/`pids.max`, `:65-72`).
- Es wird **kein** Prozess eingelegt (`addPidToCgroup`, `:74-76`).
- `memory.events`/`oom_kill` wird nie gelesen (`:78-82`).
- `killCgroup`/`cleanupCgroup` (`:89-107`) werden nie aufgerufen.

Der Commit-Titel „(fail-closed)" ist damit **nicht** durch eine Kante gedeckt: Es gibt keinen Pfad, der bei fehlendem cgroup blockiert — es gibt schlicht keinen Pfad. Das Modul ist derzeit **tote, ungetestete Funktionalität** und darf in keinem Gate-Bericht als Ressourcenisolation zitiert werden.

Der Test selbst ist ehrlich beschriftet: `'can create/apply/cleanup in a simulated cgroup dir (unit simulation, not kernel proof)'` (`tests/hyperframes-resource-governance.test.ts:21`). Er arbeitet auf `fs.mkdtempSync`-Fake-Verzeichnissen und prüft `memory.max`-Dateiinhalt. Das ist **SIMULIERT** — reale Kernel-Enforcement-Evidenz existiert nicht. Zusätzlich ist der Test schwach: `expect(fs.existsSync(cg.dir)).toBeTypeOf('boolean')` (`:36`) ist eine Tautologie, und der `else`-Zweig (`:39-41`) macht den Test auf Systemen ohne schreibbares cgroup zum reinen Detection-Assert.

**Rolle von bwrap/prlimit als Fallback:** Es gibt **keinen stillen Downgrade**. `buildSandboxedCommand` (`src/hyperframes-sandbox.ts:62-63`) wirft `BINARY_NOT_FOUND`, wenn `/usr/bin/bwrap` oder `/usr/bin/prlimit` fehlen; `src/hyperframes-runtime.ts:250-252` wandelt das in `SANDBOX_UNAVAILABLE` und bricht ab, ohne zu spawnen. Das ist **BELEGT fail-closed**.

Aber bwrap/prlimit ist **kein adäquater cgroup-Ersatz** (siehe P2.4): `RLIMIT_AS`/`RLIMIT_CPU` sind pro Prozess, nicht pro Baum, und `RLIMIT_NPROC` ist pro realer UID über den ganzen Host.

**Schwere: BLOCKER.**

**Exakte nächste Implementierungsänderung:**
1. `detectCgroupV2()` in `runHyperframesRender` vor dem Spawn aufrufen und bei `!supported || !canWriteLimits` mit `CGROUP_UNAVAILABLE` abbrechen (enforce-Pfad), damit der Commit-Titel wahr wird.
2. `createJobCgroup` → `applyCgroupLimits({ memoryMaxBytes: 1GiB, pidsMax: 128, cpuMax: '20000 100000' })` → nach `spawn` `addPidToCgroup(cg, child.pid)` — **vor** `prlimit`/`bwrap`-Exec, damit der gesamte Baum (prlimit→bwrap→hyperframes→chromium-Renderer) erfasst wird.
3. `cleanupCgroup` in einem `finally` um `runMonitoredProcess` (`src/hyperframes-runtime.ts:257`), inkl. `oom_kill`-Read **vor** dem Cleanup.
4. Test mit echtem Kernel-cgroup in CI (`unshare`/delegierter Container) — sonst bleibt es SIMULIERT und darf nicht als Gate-Evidenz gelten.

---

### P2.3 — Speicherplatzquoten (Disk)

**Code-Stellen:** `src/hyperframes-runtime.ts:234-236` (`maxOutputBytes`, clamp 500 MiB), `:268-270` (Post-hoc-Größenprüfung), `src/hyperframes-sandbox.ts:121` (`--fsize=`).

**Zustand: FEHLT** für Quoten, **BELEGT** für die Einzeldatei-Obergrenze.

Was existiert: `prlimit --fsize` begrenzt die **Größe einer einzelnen Datei**, die das Kind schreibt; `maxOutputBytes` wird nach dem Render gegen `stat(tmpAbs).size` geprüft (`:270`). Das reicht **nicht** als Disk-Quote:

- Keine Quote auf `workspaceRoot`, `out/`, `.hf-home`, `.hf-tmp`.
- Frame-/Zwischendateien (Chromium-Cache, ffmpeg-Segmente) sind unbegrenzt; `--tmpfs /tmp` (`sandbox.ts:91`) ist größenmäßig **unbegrenzt** (bwrap `--tmpfs` hat kein `size=`).
- Keine Retention/GC: jeder Versuch erzeugt `out/<name>-<jobId12>-<leaseId8>-<nonce>.mp4` (`runtime.ts:182`) — Retries und Fehlversuche akkumulieren Dateien; nichts räumt `out/` auf.
- `maxOutputBytes` greift **nach** dem Schreiben — eine 50-GB-Zwischendatei füllt die Platte, bevor die Prüfung greift (nur durch `--fsize` pro Datei gebremst).

**Schwere: MAJOR.**

**Nächste Änderung:** (a) `--tmpfs /tmp` → `size=<n>` bzw. tmpDir auf ein `tmpfs` mit Größe binden; (b) Workspace-Byte-Budget vor dem Spawn prüfen (`du`-artige Vorabprüfung gegen `RenderBudgetReservation.reservedDiskBytes`); (c) Retention-Job, der `out/*.mp4` ohne Asset-Registrierung nach N Tagen entfernt.

---

### P2.4 — Prozessbaum-Isolation

**Code-Stellen:** `src/hyperframes-sandbox.ts:83-92` (bwrap-Flags), `:117-127` (prlimit-Wrapper), `src/hyperframes-runtime.ts:111` (`detached: true`), `:118` (`process.kill(-child.pid, …)`), `:119` (5s Hard-Kill-Eskalation).

**Zustand: BELEGT** für die deklarierten Mechanismen; **FEHLT/SIMULIERT** für die Abdeckung der Chromium-Enkel.

Belegt:
- `--unshare-pid` (`sandbox.ts:85`) — eigener PID-Namespace, bwrap ist PID 1; stirbt PID 1, räumt der Kernel die Namespace-Prozesse ab.
- `--die-with-parent` (`:87`) — Namespace stirbt mit bwrap.
- `--new-session` (`:88`) — kein controlling TTY, kein TIOCSTI.
- `process.kill(-child.pid, 'SIGTERM')` mit `detached: true` (`runtime.ts:111,118`) — Prozessgruppe, nicht nur Einzel-PID; Eskalation nach 5 s auf `SIGKILL` (`:119`).
- Reale Ausführungstests: Netz-Egress blockiert, Secret-Datei außerhalb der Binds nicht lesbar, Fremddatei im selben Workspace nicht lesbar (`tests/hyperframes-sandbox.test.ts:87,101,117`) — **BELEGT(CI)**, echte `bwrap`-Ausführung, keine Mocks.

Lücke: Es gibt **keinen** Test, der einen Enkel-Prozess (Chromium-Renderer) erzeugt und dessen Terminierung bei Timeout/STOP nachweist. Die Kette `prlimit → bwrap(--unshare-pid) → hyperframes → chromium` ist plausibel abgedeckt (PID-Namespace-Kollaps), aber **nicht verifiziert**. Zusätzlich: `process.kill(-pid)` sendet an die **Host**-Prozessgruppe; bei `--unshare-pid` erreichen Signale die Namespace-Kinder nicht direkt — die Terminierung hängt am Namespace-Kollaps, nicht an Signalzustellung. Für SIGKILL akzeptabel, für SIGTERM (graceful) faktisch wirkungslos.

**Schwere: MAJOR** (Abdeckung unbelegt, nicht falsch).

**Nächste Änderung:** Test mit einem Skript, das einen Kind-Kind-Prozess (`sleep`) startet; nach Timeout prüfen, dass keine Restprozesse (`ps`/`/proc`-Scan nach Kommandozeilen-Marker) überleben.

---

### P2.5 — OOM-Erkennung

**Code-Stelle:** `src/hyperframes-runtime.ts:258` (`signal`), `:262` (`if (r.code !== 0) … RENDER_FAILED:${r.code}`).

**Zustand: FEHLT.**

- OOM via cgroup ist nicht erkennbar, weil cgroups nicht genutzt werden (P2.2).
- Ein OOM-Kill des Kernels erscheint als `signal: 'SIGKILL'` + `code: null`. Der Code mappt das auf `RENDER_FAILED:null` (`:262`) — **ununterscheidbar** von externem SIGKILL, bwrap-Abbruch oder `prlimit`-Eskalation.
- Keine `oom_kill`-Zählung (`readCgroupOomKillCount` ist toter Code), kein `memory.events`-Evidence-Feld, kein eigenes `OOM_KILLED`-Fehlercode.
- Kein Retry-Sturm: Das ist **BELEGT gut**. `executeHyperframesRenderJob` gibt bei `!result.ok` `retryable: false` (`src/hyperframes-render.ts:135`) → `failJob` terminal `FAILED`. Nur geworfene Exceptions sind retryable (`:148-149`), und `maxAttempts: 2` (`:67`) plus `computeBackoffMs` (`jobs.ts:598-601`, max 30 s) begrenzen das. Ein deterministischer OOM wird also **nicht** wiederholt. (Die Kehrseite: transiente Render-Fehler werden auch nicht wiederholt — siehe MINOR m4.)

**Schwere: MAJOR.**

**Nächste Änderung:** Nach Prozessende `readCgroupOomKillCount(cg) > 0` prüfen und `error: 'OOM_KILLED'` mit `evidence.oomKilled: true` setzen; im Handler `retryable: false` beibehalten, aber `lastError='OOM_KILLED'` für Operator-Sichtbarkeit.

---

### P2.6 — Timeout / Cancellation

**Code-Stellen:** `src/hyperframes-runtime.ts:121` (Runtime-Timeout), `:234` (Clamp 1 s–600 s), `:122-131` (Heartbeat-Intervall mit STOP/Kill/Lease/Budget), `src/jobs.ts:167-171` (`timeoutAt` beim Enqueue), `:390-405` (JOB_TIMEOUT-Recovery).

**Zustand: BELEGT** für alle Einzelpfade, **MAJOR-Lücke** in der Kombination.

Belegt:
- Runtime-Timeout → SIGTERM, nach 5 s SIGKILL (`runtime.ts:119,121`), danach `TIMEOUT` (`:261`) und `rm(tmpAbs)`.
- Cancellation-Pfade im 1-s-Intervall: STOP → `STOP_REQUESTED`, Kill-Switch → `KILL_SWITCH_ACTIVE`, Lease weg → `LEASE_LOST`, Budget weg → `BUDGET_BLOCKED` (`:125-128`); jeder Fehler im Callback → `stopChild('LEASE_LOST')` (**fail-closed**, `:130`).
- Pre-Checks vor dem Spawn (`:158-161`), Post-Checks nach dem Prozess (`:264-266`).
- Job-Timeout: `recoverWorkspaceExpiredJobs` setzt `JOB_TIMEOUT` (`jobs.ts:395`).

Lücken:
1. **Job-Timeout vs. Render-Timeout sind ungekoppelt und widersprüchlich.** `enqueueHyperframesRender` setzt `timeoutAt = now + 300_000` (`render.ts:68` + `hyperframesJobPayloadSchema.timeoutMs` Default 300 000) **bei der Einreihung**, während der Render `render.timeoutMs` (Default 120 000, **Max 600 000**, `contract.ts:20`) nutzt und `runHyperframesRender` **kein** `timeoutMs`-Override aus dem Job übergeben bekommt (`render.ts:113-131`). Folgen:
   - Ein Job, der 290 s in der Queue wartet, wird 10 s nach Renderstart per `JOB_TIMEOUT` requeued, **während der Render weiterläuft** → parallele Zweitausführung (zweiter Claim, zweite Ausgabe), erst durch Fencing auf DB-Ebene gestoppt.
   - Ein Render mit `render.timeoutMs = 600_000` überlebt `timeoutAt` systematisch.
2. **Abbruch während des Sandbox-Starts:** `buildSandboxedCommand` (`runtime.ts:242-253`) ist synchron und wird zwischen zwei Governance-Checks ausgeführt; danach folgt `spawn` ohne erneuten STOP-Recheck. Fenster ist klein (Millisekunden), aber vorhanden.
3. **ffprobe-Phase ist nicht abbrechbar:** `probeMp4` nutzt `spawnSync` (`src/hyperframes-ffprobe.ts:1,115`). Ein hängendes ffprobe blockiert den Event-Loop und ignoriert STOP/Kill/Lease vollständig. Kein Timeout auf dem ffprobe-Aufruf nachweisbar.

**Schwere: MAJOR.**

**Nächste Änderung:** (a) `timeoutAt` beim **Claim** setzen (nicht beim Enqueue) — `timeoutAt = claimNow + jobTimeoutMs` in `claimDueJobs`/`claimJobById`; (b) `timeoutMs` des Jobs an `runHyperframesRender` durchreichen und `job.timeoutMs = render.timeoutMs + Reserve` erzwingen (Schema-`refine`); (c) `probeMp4` auf async `spawn` mit Timeout umstellen; (d) STOP-Recheck unmittelbar vor `spawn`.

---

### P2.7 — STOP / Kill-Switch

**Zustand: BELEGT — vollständig und redundant.** Das ist der stärkste Teil der Implementierung.

| Pfad | Stelle |
|---|---|
| Enqueue | `render.ts:58-60` (`assertStop` + `isKillSwitchActive` in Tx) |
| Ausführung Start | `render.ts:49-53` (`assertCanExecute`), `:97` |
| Claim (Batch) | `jobs.ts:311` (vor Tx), `:330` (in Tx, TOCTOU-Fenster geschlossen) |
| Claim (byId) | `jobs.ts:1053-1056`, `:1077` |
| Runtime Pre | `runtime.ts:158-159` |
| Runtime Heartbeat 1 s | `runtime.ts:125-126` |
| Runtime Post | `runtime.ts:264-265` |
| Recovery bleibt erlaubt | `jobs.ts:309-310` (Kommentar + Code: Stop blockiert Claims, nicht Settlement) |
| Engine-Tick | `engine.ts:334-341` (Kill → `continue`, STOP-Recheck) |

Workspace-scoped (`withWorkspaceTransaction` + `isKillSwitchActive(workspaceId, tx)`), nicht global. `stopGateStatus` ist fail-closed bei FS-Fehlern (`stop-gate.ts:57-60`) und wird pro Aufruf neu geprüft (kein Cache → TOCTOU geschlossen; dokumentiert `stop-gate.ts:1-10`).

Einzige Restlücke: ffprobe-Phase (P2.6.3) ist nicht unterbrechbar.

**Schwere: MINOR** (nur die ffprobe-Lücke).

---

### P2.8 — Monotone Fencing-Tokens

**Code-Stellen:** `jobs.ts:322` (`leaseId = randomUUID()`), `:466-471` (complete-Fence), `:546-551`, `:575-580` (fail-Fence), `:421-430` (heartbeat-Fence), `:84-94` (Dirty: `leaseValid` mit `FOR UPDATE`, ohne `.catch`).

**Zustand: BELEGT (Sicherheit) / FEHLT (Monotonie).**

Frage „Kann ein abgelaufener Worker nach Lease-Verlust noch complete/fail/heartbeat?" — **Nein**, doppelt abgesichert:

1. **Vorprüfung (Lesepfad):** `completeJob` liest den Job und prüft `if (job.leaseId) { if (!opts.leaseId || !leaseMatches(...)) return job; }` (`jobs.ts:457-461`). Ein neuer Claim vergibt eine neue UUID (`:322`) ⇒ alte Lease-ID matcht nie.
2. **Atomare Schreibprüfung:** `updateMany({ where: { id, workspaceId, status, leaseId, leaseOwner, leaseExpiresAt: { gte: now } } })` (`:466-471`, `:546-551`, `:575-580`). Die Expiry-Bedingung wird **im UPDATE** in PostgreSQL evaluiert, nicht clientseitig ⇒ atomar gegenüber der Zeile. `count !== 1` ⇒ kein Schreibvorgang.
3. **heartbeat:** identische WHERE-Struktur (`:421-430`), zusätzlich Vorprüfung `job.leaseExpiresAt < now → return job` (`:418`).
4. **`leaseValid` (Dirty):** `SELECT … FOR UPDATE` mit `leaseId`, `leaseOwner`, `status='RUNNING'`, `leaseExpiresAt > now` (`render.ts:84-94`). Das Dirty-Diff hat `.catch(() => false)` **entfernt** — DB-Fehler werfen jetzt und landen im Runtime-Intervall-`catch` → `LEASE_LOST` (fail-closed, `runtime.ts:130`). Das ist eine **Verbesserung**, weil ein stiller `false` vorher ebenfalls blockte, aber ohne Diagnose.

**Aber:** Es gibt **keine monotone Fencing-Nummer**. `leaseId` ist eine zufällige UUID pro Claim. Das garantiert **Eindeutigkeit** (ausreichend für Mutual Exclusion und „last-writer-loses") aber **keine totale Ordnung** — für Audit-/Replay-Zwecke ist nicht ableitbar, welcher Claim der jüngere war. Zusätzlich: Die Fence-Bedingung ist **an `opts.leaseId` gekoppelt** (`jobs.ts:467`). Ein Aufruf ohne `leaseId` (Admin-/Übergangspfad) hat **keine** Expiry-Fence und kann einen `RUNNING`-Job mit aktivem Lease abschließen — im Worker-Pfad nicht erreichbar (`render.ts:73` `String(job.leaseId ?? '')` ist für geclaimte Jobs nie leer), aber die API lässt es zu.

**Schwere: MINOR** (Sicherheit hält; Ordnung/Audit fehlt). Empfehlung: `Job.fencingToken BigInt @default(0)`, bei jedem Claim `fencingToken = fencingToken + 1`, alle Worker-Schreibpfade `AND fencingToken = $token AND fencingToken >= $token`.

**Tests:** `tests/jobs.test.ts:44-81` (Dirty) belegt exakt den geforderten Fall: Lease künstlich abgelaufen → `completeJob` ⇒ `status` bleibt `RUNNING`, `payload` ohne `result`; `failJob` ⇒ `status` bleibt `RUNNING`. **BELEGT (Code)**, CI-Ausführung **FEHLT** (Dirty-Stand nicht gepusht).

---

### P2.9 — Netzwerkisolation

**Zustand: BELEGT(CI) — unverändert gültig.**

- `--unshare-net` (`sandbox.ts:84`), `policy.allowNetwork: false` ist im Typ als Literal erzwungen (`sandbox.ts:16`), Laufzeit-Guard `if (policy.allowNetwork !== false) throw NETWORK_MUST_BE_DISABLED` (`:64`).
- Reale Ausführungsevidenz: `tests/hyperframes-sandbox.test.ts:87-99` führt `curl https://example.com` im Sandbox aus und erwartet Nicht-Null-Exit + DNS/Network-Fehler. Kein Mock. **BELEGT(CI)**.
- Zusätzlich HTML-Scan als Pre-Gate: `scanHtmlForRemoteRefs` (`runtime.ts:174-178`) blockt `https:`/`http:`/`//`/`file:` in src/href/poster/action/data/background, CSS `url()`/`@import`, `fetch()`/`import()`; `data:` bewusst erlaubt (`freeonly-guard.ts:19-30`).
- Ob der HTML-Scan lückenhaft ist (z. B. `<base href>`, SVG `xlink:href`, JS-String-Konkatenation), ist sekundär, weil `--unshare-net` die harte Grenze ist. Das ist die richtige Schichtung (Defense in Depth, nicht Detection-as-Control).

**Schwere: — (bestanden).** Restrisiko: `--unshare-net` schützt nicht gegen Unix-Domain-Sockets auf gebundenen Pfaden; `/proc` ist als `--proc` gemountet (kein Host-`/proc`), also kein `AF_UNIX`-Leak über `/run`. Akzeptabel.

---

### P2.10 — Unveränderliche Render-Evidence

**Code-Stellen:** `runtime.ts:291-302` (no-clobber `link()`, `stat`, `sha256File`), `:299-302` (SHA-Mismatch → Datei löschen + Fehler), `render.ts:106` (einziges AuditEvent), `render.ts:139-144` (complete mit `data`).

**Zustand: TEILWEISE BELEGT — Kernmechanik stark, Persistenz/Registrierung FEHLT.**

Belegt:
- **No-clobber:** `fs.promises.link(tmpAbs, outAbs)` ist atomar und schlägt bei existierendem Ziel mit `EEXIST` fehl → `OUTPUT_EXISTS:<file>` (`:291-294`). Kein `rename`, kein Überschreiben.
- **SHA256:** über die finale Datei (`:298`), Cross-Check gegen den ffprobe-Pfad-SHA (`:299-302`); bei Mismatch wird die Ausgabedatei gelöscht.
- **Qualitäts-Gate:** ffprobe + `validateMp4Metadata` (Codecs, minWidth/minHeight) vor der Finalisierung (`:280-289`), fail-closed wenn `ffprobe` fehlt und `requireFfprobe` (`:276-279`).
- **Evidence-Struktur:** `command/args/startedAt/finishedAt/exitCode/signal/timedOut/stopRequested/killSwitchActive/leaseLost/stdoutTail/stderrTail` + `manifest` + `quality` + `releaseIntent: 'NOT_RELEASED'` (`:146-147`, `:303`). Args werden redigiert (`<input-html>`, `<tmp-output>`, `:258`).

Fehlt:
- **Kein `AuditEvent` im Erfolgsfall.** `grep writeAuditEvent src/hyperframes-*.ts` → genau **ein** Treffer: `hyperframes_render_blocked` (`render.ts:106`). Ein erfolgreicher Render schreibt **kein** domänenspezifisches Audit. Was bleibt, ist `engine_job_succeeded` (`engine.ts:232-241`) mit `{jobId, jobType, outcome, error}` — **ohne** `sha256`, `outputPath`, `manifest`, `quality`. Die eigentliche Render-Evidence liegt nur im `Job.payload.result`-JSON.
- **Kein Append-only-Schutz** dieser Evidence: `Job.payload` ist per `update` mutierbar; jeder `completeJob`-Aufruf mit `data` überschreibt sie (`jobs.ts:477`). Es gibt keine Hash-Kette und keine unveränderliche Ablage.
- **`releaseIntent` ist ein String, kein erzwungener Zustand** — kein DB-Constraint, kein Approval-Gate.

**Schwere: MAJOR** (Mechanik gut, Nachweisbarkeit unzureichend).

**Nächste Änderung:** Nach erfolgreichem `completeJob` ein `AuditEvent` `hyperframes_render_succeeded` mit `{jobId, sha256, bytes, outputPath (relativ), manifestDigest, quality, releaseIntent:'NOT_RELEASED'}` schreiben — in derselben Transaktion wie `completeJob` (`writeAuditEvent` akzeptiert `tx`, vgl. `jobs.ts:679-686`).

---

### P2.11 — Manifest-gepinnte Runtime

**Code-Stellen:** `src/hyperframes-manifest.ts:25-53`, `src/hyperframes-runtime.ts:196-232`, `src/hyperframes-render.ts:101-109`.

**Zustand: BELEGT für Binary-Pinning, FEHLT für Policy-Durchsetzung.**

Belegt:
- `loadManifest` validiert strikt per Zod (`manifestVersion: literal(1)`, `status`-Enum, `sha256`-Regex 64 hex).
- `verifyBinary` (`:34-44`): `MISSING_BLOCKED`/`UNVERIFIED_BLOCKED` → fail; Pfad muss absolut + existent; `sha256` Pflicht; **echter Datei-Hash** wird nachgerechnet (`sha256FileSync`, `:40-41`); `approved === false` → fail.
- Zwei Gates hintereinander: Handler-Gate (`render.ts:101-109`, schreibt Audit + `failJob`) **und** Runtime-Gate (`runtime.ts:199-213`). Doppelt, unabhängig. `requireManifest` Default **true** (`:196`, `:211-212`) → ohne `manifestPath` `RUNTIME_MANIFEST_REQUIRED`.
- Binary-Pinning ohne Env-Bypass: `HYPERFRAMES_BIN` wird bewusst **nicht** konsultiert (`contract.ts:54`); PATH-Lookup ist verboten (`runtime.ts:232` prüft `path.isAbsolute` + `existsSync`); bei verifiziertem Manifest **muss** `bin === manifest.binaries.hyperframes.path` (`:226-231`), `BINARY_PATH_MISMATCH` sonst. Child-Env bekommt nur absolute Manifest-Pfade (`pinnedRuntimeEnv`, `:91-100`).

**Lücken (MAJOR):**
1. **Der `policy`-Block des Manifests wird geparst, aber nie durchgesetzt.** `runtimeManifestSchema.policy` = `{networkIsolationRequired, sandboxRequired, pinnedBinariesRequired, failClosed}` (`manifest.ts:18`). `grep "policy\." src/*.ts` → **null Treffer**. `verifyManifest` (`:46-53`) prüft nur die `binaries`-Liste. Ein Manifest mit `policy.failClosed: false` oder `policy.sandboxRequired: false` wird akzeptiert und der Code ignoriert es. Das ist **tote Sicherheits-Deklaration** — gefährlich, weil das Manifest in `gate-matrix.json` als Evidenz zitiert wird.
2. **`VERIFIED_LOCAL` ≠ `VERIFIED_APPROVED` wird nicht unterschieden.** Der Dateikopf von `render.ts:5-7` behauptet „VERIFIED+APPROVED with pinned SHA256", aber `verifyBinary` akzeptiert `status: 'VERIFIED_LOCAL'` mit `approved !== false` — ein fehlendes `approved`-Feld (`optional()` in `manifest.ts:11`) gilt als OK. Für Produktionsabnahme ist das eine Doc/Code-Diskrepanz.
3. **`manifestPath` kommt aus dem Job-Payload** und ist nur `z.string().min(1)` (`render.ts:26`), wird gegen `process.cwd()` aufgelöst (`:101`). Ein absoluter Pfad (`/etc/anything.json`) wird gelesen; Zod-Parsing schlägt dann fehl → fail-closed, aber es ist ein unnötiger Arbitrary-Read-Versuch. Defense-in-Depth: auf Repo-relative Pfade unter `docs/security/hyperframes/` einschränken.
4. **`hyperframes` ist `MISSING_BLOCKED` / `path: null`** (`runtime-manifest.local-crostini.json`). Damit schlägt `verifyManifest` in dieser Umgebung **immer** fehl → der echte Renderpfad ist lokal nicht erreichbar (korrekt, aber siehe B6).

**Schwere: MAJOR.**

**Nächste Änderung:** In `verifyManifest` zusätzlich `policy.sandboxRequired`, `policy.networkIsolationRequired`, `policy.pinnedBinariesRequired`, `policy.failClosed` prüfen und `false` → Fehler; `status: 'VERIFIED_LOCAL'` nur akzeptieren, wenn explizit `allowLocal: true` (Dev) gesetzt ist, sonst `VERIFIED_APPROVED` erzwingen.

---

### P2.12 — Fail-closed bei fehlenden Capabilities

**Zustand: BELEGT — Defaults sind korrekt fail-closed.**

| Capability | Fehlt sie? | Verhalten | Stelle |
|---|---|---|---|
| Sandbox (bwrap/prlimit) | `BINARY_NOT_FOUND` | `SANDBOX_UNAVAILABLE`, kein Spawn | `sandbox.ts:62-63` → `runtime.ts:250-252` |
| Sandbox-Policy | `NETWORK_MUST_BE_DISABLED` / `SANDBOX_PATH_*` | Throw, kein Spawn | `sandbox.ts:64-79` |
| Manifest | `RUNTIME_MANIFEST_REQUIRED` | Block | `runtime.ts:211-212` |
| Manifest ungültig | `RUNTIME_MANIFEST_INVALID` | Block | `runtime.ts:207-210` |
| Binary nicht gepinnt | `BINARY_NOT_PINNED` / `BINARY_PATH_MISMATCH` | Block | `runtime.ts:221`, `:227-229`, `:232` |
| ffprobe | `QUALITY_GATE_FFPROBE_REQUIRED` | Block | `runtime.ts:276-279` |
| cgroup | — | **kein Gate, weil nicht verdrahtet** | P2.2 |
| Budget | `RESOURCE_BUDGET_RESERVATION_UNAVAILABLE` | Block | `render.ts:121-124` |
| Governance-Callbacks | `GOVERNANCE_CALLBACK_REQUIRED:<k>` | Block | `runtime.ts:53-57` + Test `runtime.test.ts:57-63` |

Defaults: `enforceSandbox = opts.enforceSandbox !== false` → **true** (`:238`); `requireManifest = opts.requireManifest !== false` → **true** (`:196`); `requireFfprobe = opts.requireFfprobe ?? requireManifest` → **true** (`:275`). Der Handler setzt alle drei explizit (`render.ts:128-130`).

**Restlücke (MINOR):** Es gibt keinen **umgebungsgebundenen** Lockdown. Ein Aufrufer kann `enforceSandbox: false` übergeben (Tests tun das, `runtime.test.ts:68`). Ein Produktions-Guard (`if (process.env.NODE_ENV === 'production' && opts.enforceSandbox === false) throw`) fehlt. Empfehlung: Opt-out nur zulassen, wenn `process.env.HYPERFRAMES_ALLOW_UNSANDBOXED === '1'` **und** nicht `production` — oder Opt-out-Flag ganz entfernen und Tests über Dependency-Injection lösen.

**Schwere: MINOR.**

---

## 3. Prüfmatrix Phase 4 (Durable Engine)

### P4.13 — Persistente Leases + Renewal

**Code-Stellen:** `jobs.ts:308-361` (Claim), `:408-442` (Heartbeat), `render.ts:81-83` (Dirty: `extendMs`), `engine.ts:173-177` (Keepalive), `engine.ts:42` (`DEFAULT_ENGINE_LEASE_TTL_MS = 60_000`), `:278` (Clamp 5 s–1 h).

**Zustand: BELEGT für Persistenz/Claim, MAJOR-Lücke bei der Fail-closed-Semantik des Renewals.**

Belegt:
- Claim ist **atomar**: `UPDATE "Job" … WHERE id IN (SELECT … FOR UPDATE SKIP LOCKED) RETURNING *` (`:331-357`). `SKIP LOCKED` verhindert Thundering Herd; `attempts = attempts + 1` im selben Statement; `leaseId`/`leaseOwner`/`leaseExpiresAt` in einem Write.
- Recovery **vor** dem Claim im selben Tx-Kontext (`:316-319`), Kill-Switch-Auswertung ebenso.
- Renewal: `heartbeatJob` schreibt `leaseExpiresAt = now + extendMs` (`:420-437`) mit vollständiger Fence im WHERE.
- **Dirty-Diff (Verbesserung):** `render.ts:81-83` ruft `heartbeatJob(..., { workspaceId, extendMs: leaseTtlMs })` — vorher `{ workspaceId, leaseTtlMs }`, was **kein** Feld von `HeartbeatOptions` ist (`jobs.ts:52-56`) und die Default-TTL (30 s) statt der Job-TTL verwendet hätte. Der verbleibende `as any`-Cast ist entfernt, `heartbeatJob` wirft jetzt real (kein `.catch(() => undefined)` mehr in `render.ts:82`).
- Runtime-Heartbeat-Intervall: 1 s (`runtime.ts:236`), Renewal um `leaseTtlMs` (Engine 60 s) ⇒ ~60× Reserve vor Ablauf. **Kein** Renewal-Race.

**Lücke (MAJOR): `heartbeatJob` ist bei Lease-Verlust nicht fail-closed, sondern ein stiller No-Op.**
`heartbeatJob` gibt bei `job.status !== 'RUNNING'` (`:415`), Lease-Mismatch (`:416`) oder abgelaufener Lease (`:418`) **den Job zurück, ohne zu werfen**; `result.count !== 1` (`:438-440`) wirft ebenfalls nicht. Der Aufrufer in `render.ts:81-83` prüft den Rückgabewert nicht. Konsequenz: Ein Renewal, das *nicht* stattgefunden hat, sieht wie Erfolg aus. Die Erkennung hängt allein am nachgelagerten `isLeaseValid()` im nächsten 1-s-Tick — funktioniert, ist aber eine **indirekte** statt **direkte** Fehlerkennzeichnung.
Zweite, gravierendere Asymmetrie: Der **Legacy-Keepalive** für `WORKFLOW_RUN` verschluckt Fehler vollständig — `heartbeatJob(...).catch(() => undefined)` (`engine.ts:175`). Dort gibt es kein `isLeaseValid`-Gegengewicht; Lease-Verlust fällt erst beim `settleJob` auf. Das ist ein bestehender Phase-4-Defekt, den der Dirty-Stand nur für HyperFrames behebt.

**Schwere: MAJOR.**

**Nächste Änderung:** `heartbeatJob` soll bei fehlgeschlagener Fence `throw Object.assign(new Error('LEASE_LOST'), { code: 'LEASE_LOST' })` — oder ein `{ renewed: boolean }` zurückgeben, das der Aufrufer **prüfen muss**. Analog `engine.ts:175`: `then(r => { if (!r?.renewed) abort(); }).catch(abort)`.

---

### P4.14 — Fencing, atomare Fertigstellung, idempotente Asset-Registrierung

**Fencing:** siehe P2.8 — **BELEGT**.

**Atomare Fertigstellung (Dirty-Stand):** `completeJob` (`jobs.ts:444-492`) und `failJob` (`:494-596`) sind **atomar** im Sinne von „ein einzelnes `UPDATE … WHERE <fence>`":

```ts
const result = await tx.job.updateMany({ where, data: { status: 'SUCCEEDED', finishedAt: now, leaseId: null, … } });
if (result.count !== 1) return tx.job.findUnique({ where: { id: jobId } });
```

kein Read-Modify-Write der Status-Transition, keine `SELECT`+`UPDATE`-Lücke: Die Bedingung `status = job.status` (aus dem Vorab-Read) plus `leaseId` plus `leaseExpiresAt >= now` wird im Statement ausgewertet. **BELEGT.**

**Doppel-Complete:** `if (job.status === 'SUCCEEDED') return job;` (`:451`) — idempotent; zweiter Aufruf schreibt nicht. `updateMany.count === 0` im Wettlauf → Rückgabe des aktuellen Jobs, kein Fehler, keine Doppel-Mutation. **BELEGT.**

**Aber — Blocker B5 (Dirty-Stand): Der fenced Fehlschlag wird verschluckt.**
`completeJob` gibt bei abgelaufener Lease den **unveränderten** Job zurück (`:488-490`). In `executeHyperframesRenderJob`:

```ts
await completeJob(jobId, { …, data: { ...result, releaseIntent: 'NOT_RELEASED' } });
return { outcome: 'succeeded' };          // render.ts:139-145
```

Der Rückgabewert wird **ignoriert**. Folgen:
1. Der Handler meldet `succeeded`, obwohl der Job noch `RUNNING` ist.
2. `engine.ts:232-241` schreibt `engine_job_succeeded` ins Audit — **falsche Evidenz**.
3. Der `result` (sha256, bytes, outputPath) wird **nie** persistiert; die Ausgabedatei bleibt unregistriert zurück.
4. `recoverWorkspaceExpiredJobs` setzt den Job später auf `RETRY_WAIT`/`DEAD_LETTER` — der Job wird erneut gerendert, obwohl die Datei bereits existiert.

Dasselbe Muster gilt für den Legacy-Pfad: `settleJob` (`engine.ts:132-147`) ignoriert den Rückgabewert von `completeJob`, der Aufrufer wertet nur `outcome` aus. Die Dirty-Fence ändert damit **stillschweigend** die Semantik eines bestehenden Pfades.

**Idempotente Asset-Registrierung: FEHLT vollständig.**
`grep "assetVersion|AssetVersion|mediaSource|MediaSource|registerAsset" src/hyperframes-*.ts src/engine.ts` → **kein Treffer**. Es gibt auf diesem Branch **keine** Registrierung des Render-Outputs im Datenmodell (kein `AssetVersion`, kein `MediaSource`-Eintrag, keine Provenienz-Verknüpfung Job→Asset). Der Output existiert ausschließlich als Datei unter `workspaceMediaPath(workspaceId, '')/out/…` plus JSON in `Job.payload.result`. Damit fehlt die Grundlage für „idempotente Registrierung": es gibt nichts, was idempotent wäre.

**Schwere: BLOCKER (B4/B5).**

**Nächste Änderung:**
1. `completeJob` soll ein Ergebnisobjekt `{ applied: boolean, job }` liefern; alle Aufrufer (`render.ts:139`, `engine.ts:136`) müssen `applied === false` als `LEASE_LOST` behandeln (kein `succeeded`-Audit, kein Output-Claim).
2. `AssetVersion`-Registrierung in **derselben** Transaktion wie `completeJob`: `upsert` über `(jobId, attempt)` oder Content-`sha256` als Idempotenz-Anker; `AuditEvent 'hyperframes_render_succeeded'` mit `sha256`/`outputPath`/`manifest`/`quality`.
3. Bei Fenced-Fehlschlag: Ausgabedatei entweder löschen oder als `ORPHANED` markieren (Retention-Job), damit kein verwaister Doppel-Render entsteht.

---

### P4.15 — Budget/Abrechnung, Crash Recovery, Retry/DLQ, Workspace-Isolation, isolierte DB-Abnahme

**(a) Budget + Abrechnung:** siehe P2.1 — **FEHLT** (Stub).

**(b) Crash Recovery: BELEGT, aber mit Liveness-Blocker B3.**
- `recoverWorkspaceExpiredJobs` (`jobs.ts:372-406`) läuft (i) im Engine-Tick (`engine.ts:331`, vor dem Claim) und (ii) am Anfang jedes `claimDueJobs` (`:317`) sowie (iii) in `claimJobById` (`:1064`).
- Zwei Statements: Lease-Expiry → `RETRY_WAIT`/`DEAD_LETTER` mit `lastError='LEASE_EXPIRED'` (`:373-388`); Job-Timeout → `JOB_TIMEOUT` (`:390-405`).
- Worker stirbt → Lease läuft ab → `RETRY_WAIT` → `claimDueJobs` greift sie wieder auf (`:346-351`). **Der Requeue-Pfad existiert und ist belegt.**

**Aber B3:** `timeoutAt` wird **nirgends** zurückgesetzt. `grep timeoutAt src/jobs.ts` → nur `createJob:167-171`, `createJob:221`, Claim-Filter `:350`, Recovery-WHERE `:403-404`, `isJobTimedOut:922-923`. Konsequenz: Ein per `JOB_TIMEOUT` auf `RETRY_WAIT` gesetzter Job hat weiterhin `timeoutAt < now`. Der Claim-Filter verlangt `k."timeoutAt" IS NULL OR k."timeoutAt" > now` (`:350`) ⇒ der Job ist **permanent unclaimbar**. `recoverWorkspaceExpiredJobs` fasst nur `status = 'RUNNING'` an ⇒ er erreicht `DEAD_LETTER` nie. Ergebnis: **Zombie in `RETRY_WAIT`**, unsichtbar für den Scheduler, sichtbar nur als Zähler in `getJobRuntimeStatus` (`:843`). Betroffen sind alle Job-Typen mit `timeoutMs`, insbesondere `HYPERFRAMES_RENDER` (`render.ts:68` setzt `timeoutMs` explizit). Kein Test deckt das ab (`grep JOB_TIMEOUT tests/` → 0 Treffer).

**(c) Retry + Dead-Letter: BELEGT, mit Semantik-Inkonsistenz.**
- Zustände: `DEAD_LETTER` existiert als echter Enum-Wert (Schema `JobStatus`, `jobs.ts:21`) und wird von `failJob` gesetzt, wenn `retryable && attempts >= maxAttempts` (`:528-531`). Kein separater DLQ-Store, aber ein terminaler Zustand mit `requeueDeadLetterJob` (`:766-805`).
- Backoff: `computeBackoffMs` = `min(30_000, 1000·2^(attempt−1)) + jitter` (`:598-601`).
- **Inkonsistenz:** `executeHyperframesRenderJob` gibt bei `!result.ok` **immer** `retryable: false` (`render.ts:135`) — auch bei transienten Fehlern (Timeout, ENOSPC, OOM). Nur geworfene Exceptions sind retryable (`:148-149`), wobei `STOP_ACTIVE`, `KILL_SWITCH_ACTIVE`, `RUNTIME_NOT_VERIFIED*` ausgenommen sind. `maxAttempts: 2` (`:67`). Ein `TIMEOUT` bei 120 s ist damit **sofort terminal** — für ein 10-Minuten-Render-Setup mit warmem Chromium-Start riskant, aber bewusst konservativ.

**(d) Workspace-Isolation: BELEGT.**
- `Job` hat `ENABLE` + **`FORCE ROW LEVEL SECURITY`** (`prisma/migrations/20261101000000_phase20_job_workspace_rls/migration.sql:3-4`) mit `Job_workspace_isolation`-Policy (`:6-7`).
- Alle Job-Lesezugriffe gehen über `withWorkspaceTransaction` (`jobs.ts:268-270`, `:284`, `:327`, `:367`), das `app.current_workspace_id` setzt (AGENTS.md-Invariante).
- Zusätzlich **applikative** Doppelprüfung: `readJob` erzwingt `workspaceId`, `createJob` validiert `parentJobId`/`workflowRunId`/`agentTaskId` gegen den Workspace (`:174-185`), alle Mutationspfade prüfen `job.workspaceId !== requestedWorkspaceId` (`:504`, `:610`, `:648`, `:696`, `:733`, `:771`, `:820`, `:982`, `:1061`).
- `workspaceMediaPath(workspaceId, '')` (`render.ts:112`) isoliert das Render-Root pro Workspace; `resolveContainedPath` (`runtime.ts:63-74`) prüft realpath, Parent-realpath und Symlink-Escape.
- **Kein** Pfad in den neuen HyperFrames-Dateien umgeht `withWorkspaceTransaction` (auch `leaseValid` nicht, `render.ts:85`; die Dirty-Änderung hat den `as any`-Cast entfernt).

**(e) Isolierte Datenbankabnahme: BELEGT(CI).**
- `.github/workflows/ci.yml`: Postgres-16-Service (`:15-24`); **zwei Rollen**: `ugc_os_app` (Runtime) und `ugc_migrator` (Migrationen) (`:29-30`); explizite Rollen-Anlage mit `NOSUPERUSER NOBYPASSRLS NOCREATEDB NOCREATEROLE` in `owner-cockpit-acceptance.yml:61`.
- `npm run db:migrate:deploy` mit `MIGRATION_DATABASE_URL` (`:71`), danach ein separates `psql`-Grant-Skript (`:73-80`) — das ist die vom Auftrag gesuchte isolierte Abnahme der RLS-/Rollen-Semantik.
- `historical-upgrade-fixture`-Workflow vorhanden und im PR grün; `.github/workflows/package-02-db-upgrade-fixture.yml`.
- Damit ist die in AGENTS.md beschriebene Superuser-Abweichung lokal („`u0_a304` kann FORCE RLS umgehen") in CI **nicht** wirksam — CI-Semantik ist die Referenz, und sie ist grün.

**Schwere gesamt: BLOCKER (B3), MAJOR (Retry-Inkonsistenz), bestanden in (d)/(e).**

---

### P4.16 — Negativliste + minimaler nächster Schritt (priorisiert)

#### BLOCKER — vor jeder E2E-Probe

| # | Fehlt | Minimaler nächster Schritt | Datei/Funktion | Test |
|---|---|---|---|---|
| B1 | Echte Budgetreservierung/-abrechnung (P2.1) | Reservierungs-Migration + `reserve/settle/release` in Claim-/Complete-/Fail-Tx; `getBudgetDecision` verdrahten | `prisma/migrations/*_render_budget_reservation`, `src/jobs.ts:327,473,552`, `src/hyperframes-render.ts:121` | Reserve→Settle, Reserve→Crash→Reconcile, Doppel-Reserve idempotent |
| B2 | cgroup-v2-Enforcement (P2.2) | `detectCgroupV2` als Gate vor Spawn; `createJobCgroup`/`applyCgroupLimits`/`addPidToCgroup`/`cleanupCgroup` in `runHyperframesRender` verdrahten | `src/hyperframes-runtime.ts:238-257` | Nur mit **echtem** Kernel-cgroup gültig; Fake-FS-Test bleibt SIMULIERT |
| B3 | `timeoutAt`-Zombie + Timeout-Entkopplung (P2.6/P4.15b) | `timeoutAt` beim **Claim** setzen; `render.timeoutMs` an Runtime durchreichen; `jobTimeout ≥ renderTimeout + Reserve` erzwingen | `src/jobs.ts:331-357` (SET-Klausel), `src/hyperframes-render.ts:113-131`, `src/hyperframes-render.ts:23-28` (Schema-`refine`) | Recovery→Re-Claim→Erfolg; `JOB_TIMEOUT` endet nicht in `RETRY_WAIT` |
| B4 | Keine Output-/Asset-Registrierung (P2.10/P4.14) | `AssetVersion`-Upsert + `AuditEvent hyperframes_render_succeeded` in der `completeJob`-Tx | `src/hyperframes-render.ts:139-145`, `lib/audit.ts` | Doppel-Complete ⇒ genau 1 Asset, 1 Audit |
| B5 | Fenced-Complete still verschluckt (P4.14) | `completeJob` → `{ applied, job }`; Aufrufer behandeln `applied===false` als `LEASE_LOST` | `src/jobs.ts:488-491`, `src/hyperframes-render.ts:139`, `src/engine.ts:136` | Fenced-Complete ⇒ `outcome !== 'succeeded'`, kein Success-Audit, kein `result` im Payload |
| B6 | `hyperframes`-Binary `MISSING_BLOCKED` | Freigabe-/Pin-Prozess für hyperframes-Binary (Owner-Approval, kein unautorisierter Download) | `runtime-manifest.local-crostini.json` | `verifyManifest(...).ok === true` mit gepinntem sha256 |

#### MAJOR

| # | Fehlt | Minimaler nächster Schritt |
|---|---|---|
| M1 | Manifest-`policy` wird nicht durchgesetzt (P2.11.1) | `verifyManifest` prüft `policy.{failClosed,sandboxRequired,networkIsolationRequired,pinnedBinariesRequired}` |
| M2 | `VERIFIED_LOCAL` vs `VERIFIED_APPROVED` nicht unterschieden (P2.11.2) | Status-Gate + `approved` von `optional()` auf `required` für Produktion |
| M3 | Keine OOM-Erkennung (P2.5) | `readCgroupOomKillCount` nach Prozessende, `error='OOM_KILLED'`, `evidence.oomKilled` |
| M4 | Keine Disk-Quoten/Retention (P2.3) | `--tmpfs /tmp` mit `size=`; Byte-Budget vor Spawn; Retention-Job für `out/` |
| M5 | `prlimit --nproc` ist per-UID, nicht per-Job (P2.4) | Nur via cgroup `pids.max` lösen (B2) — `prlimit` als Zusatz, nicht als Grenze dokumentieren |
| M6 | Enkel-Prozess-Terminierung unbelegt (P2.4) | Test mit Kind-Kind-Prozess nach Timeout |
| M7 | `heartbeatJob`-Renewal nicht fail-closed (P4.13) | Throw/`{renewed}` + Prüfung in `render.ts:81` und `engine.ts:175` |
| M8 | `manifestPath` unconstrained (P2.11.3) | Repo-relatives Präfix erzwingen |
| M9 | ffprobe blockiert Event-Loop, ignoriert STOP (P2.6.3) | `spawnSync` → async `spawn` mit Timeout + Governance-Check |
| M10 | Retry-Semantik inkonsistent (P4.15c) | `result.ok===false` klassifizieren: `TIMEOUT`/`ENOSPC` retryable, `QUALITY_GATE_FAILED` terminal |
| M11 | Engine-Keepalive verschluckt Fehler (P4.13) | `.catch(() => undefined)` durch Abbruch+`failJob` ersetzen |
| M12 | Temp-Datei-Leak bei DB-Fehler im Post-Check | `try/finally` um `runtime.ts:264-302` mit `rm(tmpAbs)` |
| M13 | Keine repo-eingescheckte Phase-2/4-Checkliste → keine Requirement-Traceability | `docs/security/hyperframes/PHASE-2-4-CHECKLIST.md` mit Requirement-IDs und Gate-Zuordnung |

#### MINOR

| # | Fehlt | Minimaler nächster Schritt |
|---|---|---|
| m1 | `cancelJob` ohne AuditEvent | `writeAuditEvent 'job_cancelled'` analog `markWaitingForApproval` |
| m2 | `completeJob` ohne AuditEvent | siehe B4 |
| m3 | `withJobResult` überschreibt Payload aus stale Read | Payload per JSONB-Patch (`payload = payload \|\| jsonb_build_object('result', $1)`) |
| m4 | Kein monotoner Fencing-Token | `Job.fencingToken BigInt`, `+1` bei Claim, `>=`-Check |
| m5 | `recoverWorkspaceExpiredJobs` inkrementiert `attempts` nicht | `attempts = attempts + 1` bei Lease-Expiry-Recovery, damit DLQ-Grenze greift |
| m6 | `FOR UPDATE` in `leaseValid` alle 1 s | Auf `SELECT 1 … ` ohne `FOR UPDATE` reduzieren (WHERE-Fence genügt; Lock ist unnötige Kontention) |
| m7 | Kein `--unshare-user`/`--clearenv` in bwrap | Prüfen, ob auf Zielhost User-Namespaces verfügbar sind; `--clearenv` + explizite `--setenv` |
| m8 | Kein Produktions-Lockdown für `enforceSandbox:false` | Guard in `runHyperframesRender` bei `NODE_ENV=production` |
| m9 | cgroup-Test hat tautologische Assertion (`:36`) | Assertion entfernen oder durch echte Erwartung ersetzen |

---

## 4. Regression-Risiken des Dirty-Stands

| Risiko | Bewertung |
|---|---|
| **`completeJob`-Fence ändert bestehende Semantik still** | **HOCH.** `settleJob` (`engine.ts:132-147`) und `executeHyperframesRenderJob` (`render.ts:139`) ignorieren den Rückgabewert. Bisher galt „Aufruf erfolgreich ⇒ Job SUCCEEDED"; jetzt kann „Aufruf erfolgreich, Job unverändert" eintreten. Alle bestehenden Aufrufer müssen `applied` prüfen. |
| **`payload`-Mutation in `completeJob`** | **MITTEL.** `withJobResult(job.payload, opts.data)` überschreibt das gesamte Payload-Objekt aus einem Vorab-Read. Bei parallelen Payload-Updates (z. B. Progress-Stage durch einen anderen Pfad) gehen Änderungen verloren. |
| **`heartbeatJob`-Signatur (`extendMs`)** | **NIEDRIG.** Korrekte Nutzung des existierenden Feldes (`HeartbeatOptions.extendMs`, `jobs.ts:53`); vorher wurde `leaseTtlMs` als unbekanntes Feld übergeben (Wirkung: stille Default-TTL 30 s statt Engine-TTL 60 s). Die Korrektur ist eine echte Fehlerbehebung. |
| **`leaseValid` ohne `.catch(() => false)`** | **NIEDRIG.** Verhalten bleibt fail-closed (Exception → `LEASE_LOST` im Intervall-`catch`, `runtime.ts:130`), aber ein DB-Ausfall erzeugt jetzt einen Abbruch statt eines stillen `false`. Gewünscht. |
| **`getBudgetDecision → allowed:false`** | **BEWUSSTE VERHALTENSÄNDERUNG.** Der Renderpfad ist tot. Jeder HyperFrames-Job endet terminal `FAILED` mit `RESOURCE_BUDGET_RESERVATION_UNAVAILABLE`. Das ist korrekt (kein Fake-Erfolg), muss aber im PR-Text und im Gate-Bericht explizit stehen, sonst wird es als Regressionsschaden fehlinterpretiert. |
| **Typänderung `job: any → HyperframesJob`** | **NIEDRIG.** `HyperframesJob` ist strukturell kompatibel zu den `Prisma.Job`-Feldern, die genutzt werden (`id`, `leaseId`, `payload`). `completeJob`-Aufruf mit `data` statt `output` korrigiert einen latenten Fehler (`output` ist **kein** Feld von `JobActionOptions`, `jobs.ts:71-79`) — vorher wurde das Ergebnis vermutlich gar nicht persistiert. |

---

## 5. Was NICHT geprüft werden konnte

| Punkt | Grund |
|---|---|
| Ausführung der Tests (`vitest`) | **NOT_RUN** — kein `node_modules` im Worktree; Install/Symlink per Auftrag untersagt. |
| CI-Bewertung des Dirty-Stands | Nicht gepusht ⇒ keine CI. Alle Dirty-Aussagen sind Code-Lesung. |
| Realer cgroup-Kernel-Effekt | Kein Test führt echte cgroups aus; das Modul ist nicht verdrahtet. **SIMULIERT** in `tests/hyperframes-resource-governance.test.ts`. |
| Realer HyperFrames-Render | `hyperframes` = `MISSING_BLOCKED`, `path: null` ⇒ `verifyManifest` schlägt fehl ⇒ Renderpfad unerreichbar. Keine E2E-Evidenz vorhanden oder möglich. |
| Chromium-Enkel-Terminierung | Kein Test mit echten Enkel-Prozessen. |
| RLS-Verhalten lokal | Lokaler Superuser kann FORCE RLS umgehen (AGENTS.md); CI-Semantik (`ugc_os_app`, `NOBYPASSRLS`) ist die Referenz und ist grün. |

---

## 6. Empfehlung

**Phase 2: NICHT ABGENOMMEN.** 5 der 12 Punkte sind FEHLT (1, 2, 3, 5, 10-teilweise), 4 sind MAJOR. Positiv und tragend: P2.7 (STOP/Kill), P2.9 (Netzwerk), P2.12 (Fail-closed-Defaults) und die Pinning-Mechanik in P2.11.

**Phase 4: NICHT ABGENOMMEN.** Die Engine-Mechanik (atomarer Claim, SKIP LOCKED, RLS, Idempotenz-Savepoint, Recovery-Requeue, DLQ-Zustand) ist solide und **BELEGT**. Es fehlen: Budget (B1), Timeout-Liveness (B3), Output-Registrierung (B4), Fenced-Complete-Signal (B5) und fail-closed Heartbeat (M7).

**Reihenfolge für den Writer (minimal-invasiv, keine zweite Queue):**
1. **B5** (kleinster Fix, größter Evidenzschaden behoben): `completeJob` → `{ applied, job }`, Aufrufer prüfen.
2. **B3** (`timeoutAt` beim Claim setzen + Schema-`refine`) — ein Statement und ein Zod-Refine; behebt den Zombie und die Doppelausführung.
3. **B2** (cgroup verdrahten) — Modul existiert bereits und ist fail-closed by design; es fehlt nur die Kante + ein echter Kernel-Test.
4. **B1** (Budgetreservierung) — größter Einzelaufwand; Muster aus `media_buffer_atomic_reservations` übernehmen, aber mit eigenem Ledger und `SETTLED`/`RELEASED`.
5. **B4** (Asset/Audit) — erst sinnvoll, wenn B1 und B5 stehen.
6. **B6** (Binary-Freigabe) — organisatorisch (Owner-Approval), nicht Code.

**Wichtig für die Abnahme-Kommunikation:** Der Dirty-Stand ist eine **Verschärfung** (Fencing + Budget-Block), keine Lockerung. Aber er ist **unverifiziert** — kein CI-Lauf, und der `completeJob`-Signaturwechsel berührt bestehende Engine-Pfade. Vor jedem „PASS" muss `b395413` + Dirty-Stand durch `npm run check` in CI (mit Postgres-Service und `ugc_os_app`) gegangen sein — insbesondere `tests/jobs.test.ts`, `tests/hyperframes-*` und `tests/jobs-workspace-scope.test.ts`.

---

## Anhang A — Verbatim-Capture des geprüften Dirty-Stands

**Zweck:** Der Stand war zum Review-Ende im Worktree nicht mehr vorhanden (Finding E1). Dieses Capture ist die **einzige** verbleibende Evidenz und macht die Prüfmatrix oben reproduzierbar. Aufgenommen mit `git diff` in `/tmp/opencode/hf-prod-engine` bei `HEAD = b395413`, vor dem Verlust. `git diff --stat`: 4 Dateien, +110/−12.

Wörtlich, ohne Kürzung:

```diff

diff --git a/src/hyperframes-render.ts b/src/hyperframes-render.ts
index 5bca731..e358671 100644
--- a/src/hyperframes-render.ts
+++ b/src/hyperframes-render.ts
@@ -29,6 +29,19 @@ export const hyperframesJobPayloadSchema = z.object({
 
 export type HyperframesJobPayload = z.infer<typeof hyperframesJobPayloadSchema>;
 
+type HyperframesJob = {
+  id: string;
+  leaseId: string | null;
+  payload: unknown;
+};
+
+function getJobInput(payload: unknown): unknown {
+  if (typeof payload === 'object' && payload !== null && !Array.isArray(payload) && 'input' in payload) {
+    return payload.input;
+  }
+  return payload;
+}
+
 function assertStop(stage: string): void {
   if (stopGateActive()) throw Object.assign(new Error('STOP_ACTIVE'), { statusCode: 409, code: 'STOP_ACTIVE', stage });
 }
@@ -56,25 +69,28 @@ export async function enqueueHyperframesRender(workspaceId: string, payload: unk
   });
 }
 
-export async function executeHyperframesRenderJob(workspaceId: string, job: any, workerId: string, leaseTtlMs: number): Promise<{ outcome: 'succeeded' | 'retry' | 'failed'; error?: string }> {
+export async function executeHyperframesRenderJob(workspaceId: string, job: HyperframesJob, workerId: string, leaseTtlMs: number): Promise<{ outcome: 'succeeded' | 'retry' | 'failed'; error?: string }> {
   const leaseId = String(job.leaseId ?? '');
   const jobId = String(job.id);
-  const parsed = hyperframesJobPayloadSchema.safeParse(job?.payload?.input ?? job?.payload ?? {});
+  const parsed = hyperframesJobPayloadSchema.safeParse(getJobInput(job.payload));
   if (!parsed.success) {
     await failJob(jobId, { error: 'INVALID_INPUT', retryable: false }, { workspaceId, workerId, leaseId } as any, undefined).catch(() => undefined);
     return { outcome: 'failed', error: 'INVALID_INPUT' };
   }
   const input = parsed.data;
-  const heartbeat = async () => { await heartbeatJob(jobId, leaseId, workerId, { workspaceId, leaseTtlMs } as any).catch(() => undefined); };
+  const heartbeat = async () => {
+    await heartbeatJob(jobId, leaseId, workerId, { workspaceId, extendMs: leaseTtlMs });
+  };
   const leaseValid = async (): Promise<boolean> => {
-    return withWorkspaceTransaction(workspaceId, async (tx: any) => {
-      const rows: { id: string }[] = await tx.$queryRaw`
+    return withWorkspaceTransaction(workspaceId, async (tx) => {
+      const now = new Date();
+      const rows = await tx.$queryRaw<Array<{ id: string }>>`
         SELECT id FROM "Job" WHERE id = ${jobId} AND "workspaceId" = ${workspaceId}
           AND "leaseId" = ${leaseId} AND "leaseOwner" = ${workerId}
-          AND status = 'RUNNING' AND "leaseExpiresAt" > ${new Date()} FOR UPDATE
+          AND status = 'RUNNING' AND "leaseExpiresAt" > ${now} FOR UPDATE
       `;
       return rows.length === 1;
-    }).catch(() => false); // fail-closed
+    });
   };
 
   try {
@@ -102,7 +118,10 @@ export async function executeHyperframesRenderJob(workspaceId: string, job: any,
       checkKillSwitchActive: async () => withWorkspaceTransaction(workspaceId, (tx: any) => isKillSwitchActive(workspaceId, tx)),
       isLeaseValid: leaseValid,
       onHeartbeat: heartbeat,
-      getBudgetDecision: async () => ({ allowed: true }),
+      getBudgetDecision: async () => ({
+        allowed: false,
+        reason: 'RESOURCE_BUDGET_RESERVATION_UNAVAILABLE',
+      }),
       manifestPath: path.resolve(process.cwd(), input.manifestPath),
       requiredManifestBinaries: required,
       ffprobePath: manifest.binaries.ffprobe?.path ?? undefined,
@@ -117,7 +136,12 @@ export async function executeHyperframesRenderJob(workspaceId: string, job: any,
       return { outcome: 'failed', error };
     }
 
-    await completeJob(jobId, { workspaceId, workerId, leaseId, output: { ...result, releaseIntent: 'NOT_RELEASED' } } as any);
+    await completeJob(jobId, {
+      workspaceId,
+      workerId,
+      leaseId,
+      data: { ...result, releaseIntent: 'NOT_RELEASED' },
+    });
     return { outcome: 'succeeded' };
   } catch (e: any) {
     const error = String(e?.code ?? e?.message ?? e);
diff --git a/src/jobs.ts b/src/jobs.ts
index 0273740..d35b6ab 100644
--- a/src/jobs.ts
+++ b/src/jobs.ts
@@ -129,6 +129,13 @@ function leaseMatches(job: any, leaseId?: string | null, workerId?: string | nul
   return true;
 }
 
+function withJobResult(payload: unknown, result: unknown): Record<string, unknown> {
+  if (typeof payload === 'object' && payload !== null && !Array.isArray(payload)) {
+    return { ...payload, result };
+  }
+  return { input: payload, result };
+}
+
 function transitionAllowed(from: string, to: string): boolean {
   const transitions: Record<string, string[]> = {
     QUEUED: ['RUNNING', 'CANCELLED', 'FAILED'],
@@ -455,9 +462,11 @@ export async function completeJob(jobId: string, opts: JobActionOptions, transac
 
   if (!transitionAllowed(job.status, 'SUCCEEDED')) return job;
 
+  const now = new Date();
   const where: any = { id: jobId, workspaceId: job.workspaceId, status: job.status };
   if (opts.leaseId) {
     where.leaseId = opts.leaseId;
+    where.leaseExpiresAt = { gte: now };
     if (opts.workerId) where.leaseOwner = opts.workerId;
   }
 
@@ -465,13 +474,14 @@ export async function completeJob(jobId: string, opts: JobActionOptions, transac
     tx.job.updateMany({
       where,
       data: {
+        ...(opts.data === undefined ? {} : { payload: withJobResult(job.payload, opts.data) }),
         status: 'SUCCEEDED',
-        finishedAt: new Date(),
+        finishedAt: now,
         leaseId: null,
         leaseOwner: null,
         leaseExpiresAt: null,
         heartbeatAt: null,
-        updatedAt: new Date(),
+        updatedAt: now,
       },
     })
   );
@@ -536,6 +546,7 @@ export async function failJob(jobId: string, input: FailJobInput | string = {},
     const fencedWhere: any = { id: jobId, workspaceId: job.workspaceId, status: job.status };
     if (leaseId) {
       fencedWhere.leaseId = leaseId;
+      fencedWhere.leaseExpiresAt = { gte: now };
       if (workerId) fencedWhere.leaseOwner = workerId;
     }
     const terminalUpdate: any = await withJobTransaction(transaction, job.workspaceId, (tx) =>
@@ -564,6 +575,7 @@ export async function failJob(jobId: string, input: FailJobInput | string = {},
   const retryWhere: any = { id: jobId, workspaceId: job.workspaceId, status: job.status };
   if (leaseId) {
     retryWhere.leaseId = leaseId;
+    retryWhere.leaseExpiresAt = { gte: now };
     if (workerId) retryWhere.leaseOwner = workerId;
   }
   const retryUpdate: any = await withJobTransaction(transaction, job.workspaceId, (tx) =>
diff --git a/tests/hyperframes-runtime.test.ts b/tests/hyperframes-runtime.test.ts
index c1e19c9..cfc45cb 100644
--- a/tests/hyperframes-runtime.test.ts
+++ b/tests/hyperframes-runtime.test.ts
@@ -113,6 +113,21 @@ describe('HF-02 hyperframes runtime (hardened)', () => {
     expect(calls.length).toBe(0);
   });
 
+  it('blocks before execution when no resource budget reservation is available', async () => {
+    const { spawnImpl, calls } = makeSpawn({ createOutput: true });
+    const res = await runHyperframesRender(basePayload, {
+      jobId: 'job-budget',
+      leaseId: 'lease-budget',
+      workspaceRoot: root,
+      spawnImpl,
+      ...gov(),
+      getBudgetDecision: () => ({ allowed: false, reason: 'RESOURCE_BUDGET_RESERVATION_UNAVAILABLE' }),
+    });
+    expect(res.ok).toBe(false);
+    expect(res.error).toBe('RESOURCE_BUDGET_RESERVATION_UNAVAILABLE');
+    expect(calls.length).toBe(0);
+  });
+
   it('fails on lease loss before finalization (no output)', async () => {
     const { spawnImpl } = makeSpawn({ createOutput: true, delayMs: 5 });
     let leaseChecks = 0;
diff --git a/tests/jobs.test.ts b/tests/jobs.test.ts
index b1da8dc..6ca9bfa 100644
--- a/tests/jobs.test.ts
+++ b/tests/jobs.test.ts
@@ -28,8 +28,55 @@ describe('jobs', () => {
     const hb = await heartbeatJob(claimed[0].id, claimed[0].leaseId, 'worker-test', { now: new Date(), workspaceId: ws });
     expect(hb.heartbeatAt).not.toBeNull();
 
-    const done = await completeJob(claimed[0].id, { workspaceId: ws, leaseId: claimed[0].leaseId, workerId: 'worker-test' });
+    const renderResult = { outputPath: 'workspace/out/test.mp4', bytes: 42, sha256: 'a'.repeat(64) };
+    const done = await completeJob(claimed[0].id, {
+      workspaceId: ws,
+      leaseId: claimed[0].leaseId,
+      workerId: 'worker-test',
+      data: renderResult,
+    });
     expect(done.status).toBe('SUCCEEDED');
+    expect(done.payload).toMatchObject({ hello: 'world', result: renderResult });
+
+    await withWorkspaceTransaction(ws, (tx: any) => tx.job.deleteMany({ where: { workspaceId: ws } }));
+  });
+
+  it('fences expired leases from completing or failing jobs', async () => {
+    const email = `jobf-${Date.now()}@x.com`;
+    const slug = `jobf-${Date.now()}`;
+    const signup = await app.inject({
+      method: 'POST',
+      url: '/api/auth/signup',
+      payload: { email, password: 'password1234', workspaceName: 'JOBF', workspaceSlug: slug },
+    });
+    const ws = signup.json().workspace.id;
+    const job = await createJob({
+      workspaceId: ws,
+      type: 'HYPERFRAMES_RENDER',
+      payload: { input: { render: {} } },
+      idempotencyKey: `jobf-key-${Date.now()}`,
+    });
+    const [claimed] = await claimDueJobs(ws, 'worker-test', { now: new Date(), limit: 1, leaseTtlMs: 60_000 });
+    expect(claimed).toBeDefined();
+    await withWorkspaceTransaction(ws, (tx: any) => tx.job.update({
+      where: { id: job.id },
+      data: { leaseExpiresAt: new Date(Date.now() - 1_000) },
+    }));
+
+    const completed = await completeJob(job.id, {
+      workspaceId: ws,
+      leaseId: claimed.leaseId,
+      workerId: 'worker-test',
+      data: { outputPath: 'out/stale.mp4' },
+    });
+    expect(completed.status).toBe('RUNNING');
+    expect(completed.payload).not.toHaveProperty('result');
+    const failed = await failJob(
+      job.id,
+      { error: 'STALE_WORKER', retryable: true },
+      { workspaceId: ws, leaseId: claimed.leaseId, workerId: 'worker-test' },
+    );
+    expect(failed.status).toBe('RUNNING');
 
     await withWorkspaceTransaction(ws, (tx: any) => tx.job.deleteMany({ where: { workspaceId: ws } }));
   });
```

**Bezug:** Alle Zeilenangaben der Prüfmatrix, die mit „Dirty" markiert sind, beziehen sich auf **diesen** Diff gegen `b395413`. Zeilenangaben ohne „Dirty" gelten für den committeten Stand `b395413` und sind weiterhin direkt prüfbar.
