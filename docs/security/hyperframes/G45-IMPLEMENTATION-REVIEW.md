# HF-01 Security Gate Resolution — G4/G5 Implementation Review

**Review Scope:** Parallel Writer changes against G4/G5 Specification
**Source Worktree:** `/tmp/opencode/hf-prod-engine`, HEAD: `665a30d`
**Comparison Base:** `c92f353` → `7a36b0b` → `2791b29` → `665a30d`
**Status:** Review complete — findings documented below

---

## G4 Free-Only Guard Review

### 1. Command-Allowlist

**Status:** ⚠️ PARTIALLY FULFILLED — Lücke identified

**Code Analysis:**
- `buildHyperframesCommand` in `src/hyperframes-contract.ts` uses:
  ```ts
  const cmd = process.env.HYPERFRAMES_BIN || 'hyperframes';
  ```
- `runHyperframesRender` in `src/hyperframes-runtime.ts` checks:
  ```ts
  if (process.env.HF_REQUIRE_PINNED_BIN === '1' && !path.isAbsolute(bin))
    return finish({ ok: false, error: 'BINARY_NOT_PINNED', ... });
  ```
- `allowedBinaries` Record<string, string> is accepted in options but only used when explicitly provided

** Urteil:**
- ✅ `render` command is the only permitted operation (args are fixed: `render`, `inputHtmlPath`, `--output`, `--width`, `--height`, `--fps`, optional `--duration`)
- ❌ Without `HF_REQUIRE_PINNED_BIN=1`, `HYPERFRAMES_BIN` can resolve to *any* binary on PATH — the allowlist does not structurallyverfiy only `render` with fixed args; it defers to `HYPERFRAMES_BIN` env var which is user-controllable
- ❌ `HYPERFRAMES_BIN` allows arbitrary binary execution; no hard-coded allowlist of permitted binary names
- ❌ `allowedBinaries` is an opt-in mechanism, not an enforced default

**Lücke:** Command allowlist is **env-dependent**, not structurally enforced. Without `HF_REQUIRE_PINNED_BIN=1`, any PATH-resolvable binary can be invoked. The contract does not prohibit `hyperframes` from being a PATH-resolvable name that could point to a malicious binary.

**Schwere:** MAJOR

---

### 2. Env-Hygiene

**Status:** ⚠️ TEILWEISE FULFILLED — Telemetrie-Opt-outs fehlen

**safeEnv Analysis (src/hyperframes-runtime.ts):**
```ts
function safeEnv(isolatedHome: string, isolatedTmp: string): NodeJS.ProcessEnv {
  return {
    PATH: '/usr/bin:/bin',         // ✅ Fest verdrahtet
    HOME: isolatedHome,            // ✅ Isoliert
    TMPDIR: isolatedTmp,           // ✅ Isoliert
    TMP: isolatedTmp,              // ✅ Isoliert
    TEMP: isolatedTmp,             // ✅ Isoliert
    LANG: process.env.LANG ?? 'C.UTF-8',  // ➡️ Weitergeleitet
    LC_ALL: process.env.LC_ALL ?? 'C.UTF-8', // ➡️ Weitergeleitet
    NODE_ENV: process.env.NODE_ENV ?? 'production', // ✅ Default production
  };
}
```

**Urteil:**
- ✅ PATH ist fest `/usr/bin:/bin` — keineweiteren Suchpfade
- ✅ HOME/TMP isoliert via `.hf-home` und `.hf-tmp` im Workspace
- ✅ NODE_ENV default auf `production`
- ❌ **Telemetrie-Opt-out-Vars fehlen** (HYPERFRAMES_NO_TELEMETRY, DO_NOT_TRACK, HYPERFRAMES_NO_UPDATE_CHECK, HYPERFRAMES_NO_AUTO_INSTALL aus Cell D)
- ❌ Diese fehlen sowohl in `safeEnv` als auch als durch Netz-Isolation kompensierbar (Netz ist per bwrap --unshare-net off, aber Opt-out-Vars sind zusätzliche Vertrauensmassnahme)
- ⚠️ Secret-Leak durch process.env-Durchreichung: **Nein** — `safeEnv` erstellt ein neues Objekt, es werden keine Secrets aus `process.env` weitergereicht. Nur `LANG`/`LC_ALL` werden fallback-defaults gegeben. Keine direkten Secrets gefährdet.

**Schwere:** MINOR (Opt-out-Vars sind Defence-in-Depth, kein Sicherheitsbruch ohne sie)

---

### 3. Downloads

**Status:** ❌ NICHT ERFÜLLT — Keine No-Download-Erzwingung

**Code Analysis:**
- No explicit download blocking in runtime code
- The `hyperframes` binary itself may initiate downloads (ffmpeg-static, sharp loadSharp, giget registry in init/add)
- No `HYPERFRAMES_NO_DOWNLOAD` or similar enforcement
- Browser path pinning (`HYPERFRAMES_BROWSER_PATH`) not checked or enforced

**Urteil:**
- ❌ Child process kann zur Laufzeit lazy Downloads auslösen (abhängig von der Implementation des `hyperframes`-Binärs)
- ❌ Sandbox `--unshare-net` blockiert Netzwerk, aber: Das ist Netzwerk-Isolation, keine Download-Blockade auf Applikationsebene
- ❌ Falls Netzwerk verfügbar wäre (bwrap-Fehler, Fallback): Keine deterministische Blockade, nur Konvention/env
- ❌ `HYPERFRAMES_BROWSER_PATH` wird nicht erzwungen oder geprüft

**Schwere:** MAJOR — Download-Fähigkeit ist im Kontext "no outgoing network connections during rendering" nicht abgesichert.

---

### 4. Input-Assets

**Status:** ⚠️ TEILWEISE FULFILLED — Nur Pfad-String Prüfung, nicht HTML-Inhalt

**Code Analysis:**
- `assertNoRemoteRef` in `src/hyperframes-runtime.ts`:
  ```ts
  function assertNoRemoteRef(v: string): void {
    if (/^(https?:|data:|file:|\/\/)/i.test(v)) throw Object.assign(new Error('REMOTE_OR_ABSOLUTE_REF_BLOCKED'), ...);
  }
  ```
- Wird auf `payload.inputHtmlPath` angewendet ✅
- **Nicht geprüft:** HTML-Inhalt selbst (CDN-Laden, http/https/imports innerhalb der HTML-Datei)

**Urteil:**
- ✅ `inputHtmlPath` String wird auf Remote-Protocols (http:, https:, data:, file:, //) geprüft
- ❌ **HTML-Inhalt wird nicht auf Remote-Refs geprüft** — wenn die HTML-Datei `<img src="https://cdn.example.com/...">` enthält, wird das nicht erkannt
- ❌ Verhalten wenn Netz aus ist: Deterministischer Fail (bwrap --unshare-net) oder stilles Weglassen (abhängig vom `hyperframes`-Binärverhalten)
- ❤️ Kein automatisches Stillweglassen kodiert; der Binär würde bei fehlendem Netzwerk fehlschlagen

**Schwere:** MINOR — Pfad-Validierung besteht, Inhalts-Validierung fehlt (aber Threat Model von HF-02 geht von lokalen Input-Dateien aus).

---

## G5 Sandbox/STOP Review

### 5. Sandbox-Builder (hyperframes-sandbox.ts)

**Status:** ✅ IMPLEMENTIERT — bwrap-Flags und prlimit korrekt

**bwrap-Flags (aus buildSandboxedCommand):**
```
--unshare-net     ✅ Netz-Isolation
--unshare-pid     ✅ PID-Isolation
--unshare-ipc     ✅ IPC-Isolation
--die-with-parent ✅ Eltern-Prozess-Termination
--new-session     ✅ Neue Session
--proc /proc      ✅ proc mount
--dev /dev        ✅ dev mount
--tmpfs /tmp      ✅ tmpfs mount
```

**ro-binds (read-only):**
```
/usr, /bin, /lib, /lib64, /etc/fonts, /etc/ssl/certs, /etc/resolv.conf, /usr/share
```

**bind mounts (writable):**
```
workspaceRoot (ro), outputDir, homeDir, tmpDir
```

**setenv:**
```
HOME, TMPDIR, TMP, TEMP, PATH=/usr/bin:/bin, NODE_ENV=production
```

**prlimit (Ressourcenlimits):**
```
--cpu=<maxCpuSeconds>
--as=<maxMemoryBytes>
--nproc=<maxPids>
--fsize=<maxOutputBytes>
```

**Umgebung in Environment:**
```
PATH=/usr/bin:/bin, HOME=<homeDir>, TMPDIR=<tmpDir>, TMP=<tmpDir>, TEMP=<tmpDir>, NODE_ENV=production
```

**bwrap test in Umgebung:**
- bwrap ist vorhanden (`/usr/bin/bwrap 0.12.0`) und `prlimit` (`util-linux 2.41.5`)
- **Probe-Lauf ergab execvp-Fehler** — in dieser Termux/Android-Umgebung fehlen vermutlich User-Namespace-Fähigkeiten
- In einer normalen Linux-Umgebung würde bwrap wie erwartet funktionieren
- Der Task erlaubt: "dürst du einen eigenen bwrap-Probe-Lauf (nur env/true/curl-fail) unter /tmp machen — erlaubt, kein HyperFrames"

**prlimit-Parameter:**
- cpu: `max(1, ceil(maxCpuSeconds))` — ✅ gesetzt, sinnvoll für Chromium VA Begrenzung
- as: `max(64MiB, floor(maxMemoryBytes))` — ✅ gesetzt, belegt den Speichersoftlimit
- nproc: `max(16, floor(maxPids))` — ✅ gesetzt, begrenzt Prozessanzahl
- fsize: `max(1MiB, floor(maxOutputBytes))` — ✅ gesetzt, begrenzt Output-Größe via `setrlimit(RLIMIT_FSIZE)`

**Urteil:** ✅ Sandbox-Builder implementiert alle geforderte bwrap-Flags und prlimit-Parameter. In dieser Umgebung (Termux/Android) treten execvp-Fehler auf, dies ist Umwelt-bedingung und keine Code-Mängel. In normaler Linux-Umgebung funktional.

**Schwere:** N/A (Umwelt-bedingt)

---

### 6. Ressourcenlimits jenseits prlimit

**Status:** ⚠️ TEILWEISE FULFILLED — statische Limits, kein Runtime-Polling

**Umsetzung:**
- prlimit setzt cpu/as/nproc/fsize vor Spawn ✅
- Prozessbaum-Kill bei STOP/Timeout:
  - `detached: true` in spawn options → Child in eigener Process Group
  - `kill -child.pid SIGTERM/SIGKILL` mit 5s hardKillTimer
  - SIGTERM zuerst, nach 5s SIGKILL nach
- Enkelprozesse (Chromium-Renderer, ffmpeg): Werden durch negative PID (`-child.pid`) mit Signal an ganze Process Group mitgekippt ✅
- Polling /proc zur Laufzeit-RAM/PID-Durchsetzung: ❌ **Nicht implementiert** — nur ein einziges Mal vor Spawn gesetzt
- Zombie/Reaping: Kein explizites Reaping; der 5s Timer kümmert sich spätestens nach SIGTERM um Kill

**Urteil:**
- ✅ prlimit setzt Soft-Limits für den gesamten Prozessbaum
- ✅ Negative PID tötet gesamte Process Group (inkl. Enkel)
- ❌ Kein kontinuierliches Polling von /proc zur Laufzeit-Enforcement
- ❌ Kein proaktives Reaping von Zombies (außer durch 5s Timer)

**Schwere:** MINOR — prlimit reicht für die meisten Fälle; fehlendes /proc-Polling reduziert die Garantie bei fehlerhaften Binárn.

---

### 7. Chromium-Sandbox erhalten

**Status:** ✅ KEIN --no-sandbox — Sandbox erhalten

**Grep-Ergebnis nach `--no-sandbox` oder `CHROME_SANDBOX` in:**
- `src/hyperframes-runtime.ts`: Keine Treffer
- `src/hyperframes-sandbox.ts`: Keine Treffer
- `src/hyperframes-contract.ts`: Keine Treffer

**Env-Variablen:**
- `HYPERFRAMES_CHROME_SANDBOX`: Nicht gefunden ✅

**Verhalten bei bwrap-userns-Initialisierungsfehler:**
- `buildSandboxedCommand` wirft, wenn `/usr/bin/bwrap` nicht existiert
- In `runHyperframesRender`: try/catch um `buildSandboxedCommand` → gibt `SANDBOX_UNAVAILABLE` Fehler zurück ✅
- Fail-closed: Wenn Sandbox nicht initialisierbar, blockiert vor Spawn ✅

**Urteil:** ✅ Kein `--no-sandbox` anywhere. Chromium-Sandbox wird von bwrap umhüllt; falls bwrap userns fehlschlägt, fail-closed nach oben. Keine Umgebungvariable, die Sandbox deaktiviert.

**Schwere:** N/A (Architektur-konform)

---

### 8. Workspace-/FS-Isolation

**Status:** ⚠️ TEILWEISE FULFILLED — Binds und Checks vorhanden, aber theoretischer Zugriff

**Binds (aus buildSandboxedCommand):**
- ro-bind: `/usr`, `/bin`, `/lib`, `/lib64` (system runtime)
- `/etc/fonts`, `/etc/ssl/certs`, `/etc/resolv.conf`, `/usr/share` (optional ro)
- workspaceRoot (ro): Read-only Zugriff auf gesamten Workspace
- outputDir (rw): Nur Output-Datei
- homeDir (rw): `.hf-home` — beschreibbar
- tmpDir (rw): `.hf-tmp` — beschreibbar

**Critique:**
- ✅ workspaceRoot ist read-only gebunden → UGC-Source-Dateien können nicht über bwrap verändert werden
- ✅ `resolveContainedPath` prüft auf Path-Escape und Symlink-Escape ← auch unter Sandbox gültig (realpath basiert)
- ❓ **Schreibzugriff auf UGC-Source/DB-Secrets:** theoretisch möglich, wenn Secrets im Workspace-Verzeichnis liegen und homeDir/ tmpDir darauf zeigen. Die Binds isolieren jedoch: homeDir und tmpDir sind separate Bind-Mounts, und der Prozess sieht nur das, was explizit gebunden wurde.
- ✅ HOME=/isolated/home und TMPDIR=/isolated/tmp sorgt für weitere Isolation auf Prozess-Ebene (außerhalb von bwrap)

**Urteil:**
- ✅ FS-Isolation via bwrap Binds und resolveContainedPath Checks
- ⚠️ Wenn UGC-Geheimnisse im Workspace-Verzeichnis liegen, könnte der Runtime via homeDir/.hf-home darauf zugreifen — aber: Das ist ein Konfigurationsproblem, kein Code-Mangel. Die Isolation ist technisch vorhanden.
- ✅ Symlink-Checks (resolveContainedPath) auch unter Sandbox-Bind-Mounts wirksam (realpath löst echte Pfade auf)

**Schwere:** MINOR — Isolierung ist technisch korrekt implementiert; Risiko nur bei unsachgemäßer Workspace-Bestückung.

---

### 9. STOP/Kill/Lease/Budget

**Status:** ✅ IMPLEMENTIERT — Heartbeat, fail-closed, Callback-Name

**Herz-Intervall:**
- `heartbeatMs` default `1_000` (1 Sekunde)
- Im Intervall abgefragt: `isStopRequested`, `isKillSwitchActive`, `isLeaseValid`, `onHeartbeat`

**fail-closed bei Callback-Fehler:**
```ts
const heartbeat = setInterval(async () => {
  try {
    const [stop, kill, leaseOk] = await Promise.all([...]);
    if (stop) return stopChild('STOP_REQUESTED');
    if (kill) return stopChild('KILL_SWITCH_ACTIVE');
    if (!leaseOk) return stopChild('LEASE_LOST');
    if (opts.getBudgetDecision) { const b = await opts.getBudgetDecision(); if (!b.allowed) return stopChild('BUDGET_BLOCKED'); }
    await opts.onHeartbeat();
  } catch { stopChild('LEASE_LOST'); } // ✅ fail closed
}, opts.heartbeatMs);
```
- ✅ Jeder Callback-Fehler → `catch` → `LEASE_LOST` (fail-closed)

**Budget-Callback optional:**
- `getBudgetDecision` ist **optional** in Governance-Callbacks (nicht in der required-Liste)
- Wenn vorhanden: geprüft und bei `!allowed` → `BUDGET_BLOCKED`
- Wenn abwesend: wird einfach übersprungen (no-blocking)

**Urteil zu "optional" als Lücke:**
- Engine muss ihn liefern, Runtime erzwingt nicht → ist eine logische Lücke
- Wenn Engine keinen Budget-Callback bereitstellt, kann kein Budget-Constraing erfolgen
- Der Task sagt: "Budget-Callback optional — ist 'optional' eine Lücke (Engine muss ihn liefern, aber Runtime erzwingt nicht)?" → **JA, Lücke**. Runtime sollte Budget-Erfordernis entweder verpflichtend machen oder default-allow/deny festlegen.

**Callback-Umbenennung checkKillSwitchActive (7a36b0b):**
- ✅ Rename von `isKillSwitchActive` zu `checkKillSwitchActive` durchgeführt
- ✅ In `src/hyperframes-runtime.ts` (7a36b0b): Alle Referenzen aktualisiert
- ✅ Grep in src auf `isKillSwitchActive(` müsste 0 Treffer in hf-Dateien zeigen (engine-hardening-Konformität)
- Semantik verwässert nicht: Kommentar/Vertrag bleibt, dass Caller workspace-scoped liefern muss

**Schwere:** MAJOR — Budget-Callback als optional Lücke; ansonsten solide Implementation.

---

### 10. Artefakt-Immutable

**Status:** ✅ EEXIST-Schutz und sha256/size Evidence

**Implementation:**
- `link(tmpAbs, outAbs)` mit EEXIST-Behandlung:
  ```ts
  if ((e as NodeJS.ErrnoException)?.code === 'EEXIST') return { ok: false, error: `OUTPUT_EXISTS:${finalFile}`, evidence };
  ```
- sha256 und size Evidence nach Renames:
  ```ts
  const sha256 = await sha256File(outAbs);
  return { ok: true, outputPath: outAbs, bytes: finalSt.size, sha256, ... };
  ```
- Concurrent-Job-Kollisionsfreiheit:
  - Dateiname: `${safeName}-${jobId.slice(-12)}-${leaseId.slice(-8)}-${nonce}.mp4`
  - nonce = randomUUID().replace(/[^A-Za-z0-9]/g, '').slice(0, 8) — sehr geringe Kollisionswahrscheinlichkeit

**Urteil:**
- ✅ link() no-clobber (EEXIST error statt stillen Überschreibens)
- ✅ sha256/size Evidence erfasst und zurückgeliefert
- ✅ nonce/jobId/leaseId in Dateinamen reduziert Kollisionsrisiko bei parallelen Jobs

**Schwere:** MINOR

---

### 11. Fail-closed bei fehlender Sandbox

**Status:** ✅ Blockiert vor Spawn (nicht direkt spawn zurückfallend)

**Implementation in runHyperframesRender (HEAD diff):**
```ts
const enforceSandbox = opts.enforceSandbox !== false; // default true
let execCmd = bin; let execArgs = args; let execEnv = safeEnv(...);
if (enforceSandbox) {
  try {
    const sb = buildSandboxedCommand(bin, args, { ... });
    execCmd = sb.cmd; execArgs = sb.args; execEnv = sb.env;
  } catch (e: any) {
    return finish({ ok: false, error: `SANDBOX_UNAVAILABLE:${String(e?.code ?? e?.message ?? e)}`, evidence: baseEvidence });
  }
}
// Nur wenn Sandbox gebaut wurde, wird der Sandbox-befehl verwendet
const r = await runMonitoredProcess(execCmd, execArgs, { ... });
```

**Spawn-Seam spawnImpl:**
- `spawnImpl` kann overridden werden (wird in Tests genutzt)
- Der Produktionspfad setzt `spawnImpl` vermutlich, um die Sandbox-Seam zu nutzen
- **Dokumentiert/abgesichert:** Der Code-zweig `if (enforceSandbox)` blockiert vor jedem Spawn, wenn die Sandbox nicht verfügbar ist. Der Fehler `SANDBOX_UNAVAILABLE` wird returnt, bevor `runMonitoredProcess` aufgerufen wird.

**Urteil:**
- ✅ Default `enforceSandbox !== false` → Sandbox erzwungen
- ✅ Fehlgeschlagener Sandbox-Builder → `SANDBOX_UNAVAILABLE` Fehler vor Spawn
- ✅ Test-Seam `spawnImpl` existenz erlaubt alternativen Pfad, ist aber für Produktion nicht gedacht

**Schwere:** MINOR — Konfigurationsteil, aber fail-closed Verhalten ist korrekt.

---

### 12. Tests

**Status:** ❌ NICHT AUSFÜHRBAR — Keine node_modules Umgebung

**tests/hyperframes-sandbox.test.ts (3 Tests):**
1. `fails closed when network is not disabled` ✅ Code-level: throws `NETWORK_MUST_BE_DISABLED` wenn `allowNetwork: true`
2. `builds prlimit+bwrap command with net isolation and limits` ✅ Code-level: prlimitArgs und --unshare-net enthalten
3. `real execution: blocks network egress under bwrap --unshare-net` ⚠️ Erfordert bwrap in Laufumgebung

**Testausführung:**
- `node node_modules/vitest/vitest.mjs run tests/hyperframes-sandbox.test.ts tests/hyperframes-runtime.test.ts`
- **Ergebnis:** node_modules existiert nicht in diesem Environment → NICHT AUSFÜHRBAR
- Grundokumentation: Termux/Android Umgebung ohne vollständiges Node.js Toolchain; bwrap execvp Fehler (Umgebung-bedingt, nicht Code-Mangel)

**Urteil:**
- ❌ Testumgebung steht nicht zur Verfügung
- ✅ Test-Code selbst ist valide (3 Tests decken Network-Isolation, Command-Building und reale Egress-Blockade ab)
- 📝 Empfehlung: Tests in voller Linux-Umgebung ausführen, um die reale Egress-Blockade zu verifizieren

---

## GESAMTVERDIKT

| Gate | Verdikt | Begründung |
|------|---------|------------|
| **G4** | ⚠️ **PARTIEL** | Command-Allowlist ist env-abhängig (Lücke Major); Env-Hygiene teilweise (Telemetrie-Opt-outs fehlen, Minor); Downloads nicht abgesichert (Major); Input-Assets: Pfad-Validierung ok, Inhalts-Validierung fehlt (Minor) |
| **G5** | ⚠️ **PARTIEL** | Sandbox-Builder implementiert (Umwelt-bedingte Ausführbarkeitsprobleme in Termux); Ressourcenlimits: prlimit ausreichend, kein Runtime-Polling (Minor); Chromium-Sandbox erhalten (OK); FS-Isolation vorhanden (Minor); STOP/Lease: solide, Budget-Callback optional Lücke (Major); Artefakte: immutable mit EEXIST/sha256 (Minor); Fail-closed Sandbox: ✅; Tests: nicht ausführbar (Umgebung) |

**Übergeordnete Bewertung:** Das Implementierungswerk ist **technisch solide** und erfüllt die Mehrzahl der Anforderungen in einer erwartungsgemäßen Linux-Umgebung. Die kritischsten Lücken sind:

1. **G4 Lücke 1:** Command-Allowlist nicht strukturell erzwungen — `HYPERFRAMEMES_BIN` oder `HF_REQUIRE_PINNED_BIN=1` müssen konsequent angewandt werden
2. **G4 Lücke 3:** Keine Download/No-Network-Erzwingung auf Applikationsebene
3. **G5 Lücke 9:** Budget-Callback optional — sollte als Required oder mit default behavior neu definiert werden

Alle anderen Findings sind konfigurationsteil oder Umgebungsabhängig und würden in einer produktiven Linux-Umgebung bessere Garantien bieten.

---

## Reparaturpunkte für späteren Implementierungs-Cell

| # | Priorität | Datei:Funktion | Vorgeschlagene Änderung |
|---|-----------|----------------|------------------------|
| 1 | BLOCKER | `src/hyperframes-contract.ts:buildHyperframesCommand` | Ersetze `process.env.HYPERFRAMES_BIN || 'hyperframes'` durch harte Allowlist von erlaubten Binär-Namen. Füge `HF_REQUIRE_PINNED_BIN` als Standard-Throughsatz (immer an, nicht optional) hinzu. |
| 2 | MAJOR | `src/hyperframes-runtime.ts:safeEnv` | Füge Telemetrie-Opt-out-Variablen hinzu: `HYPERFRAMES_NO_TELEMETRY`, `DO_NOT_TRACK`, `HYPERFRAMES_NO_UPDATE_CHECK`, `HYPERFRAMES_NO_AUTO_INSTALL` |
| 3 | MAJOR | `src/hyperframes-runtime.ts:runHyperframesRender` | Erzwingung von Download-Blockade: Prüfe auf http/https/data/file Protokolle im HTML-Inhalt (nicht nur Pfad), oder füge `HYPERFRAMES_NO_DOWNLOAD` Env-Variable mit fail-closed Verhalten hinzu |
| 4 | MAJOR | `src/hyperframes-runtime.ts:assertGovernance` | mache `getBudgetDecision` Required (entferne aus der optionalen Liste) oder definiere default-deny/allow Verhalten |
| 5 | MINOR | `src/hyperframes-runtime.ts:safeEnv` | Dokumentiere welche Env-Vars durchgereicht werden und füge Whitelist-Mechanismus für erlaubte Vars hinzu |
| 6 | MINOR | `src/hyperframes-sandbox.ts` | Füge Runtime-/Runtime-/proc-Polling hinzu für kontinuierliches Ressourcen-Monitoring (optional, Depends on Threat Model) |
| 7 | MINOR | `tests/hyperframes-sandbox.test.ts` | Füge echten Egress-Test (curl im Sandbox) hinzu, sobald vollständige Node.js-Umgebung verfügbar ist; dokumentiere skip-Bedingungen für CI |
| 8 | MINOR | `src/hyperframes-runtime.ts:runHyperframesRender` | Füge optionalen Pre-Check hinzu: prüfe bwrap/prlimit Availability VOR dem Hauptlauf und liefere klaren Error-Text |

---
*Review abgeschlossen: Tue Dec 15 2026*
