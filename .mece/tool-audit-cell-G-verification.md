# TOOL-AUDIT-G — Unabhängige Verifikation/Regression der Zellen A–F (READ-ONLY)

- **Task-ID:** `TOOL-AUDIT-G`
- **Zelle:** MECE-Zelle G (unabhängige Verifikation, READ-ONLY bzgl. Code)
- **Status:** `PARTIAL_WITH_FINDINGS` — Audit vollständig durchführbar gewesen; A–F tragen die Matrix
  weitgehend, aber mit 7 BLOCKER-Widersprüchen für die Synthese-Formulierung, 3 MINOR-Punkten,
  benannten Überclaim-Risiken und 2 echten Deckungslücken (Docker-BE/FE/OB/FT; REA-Runtime).
  Kein PASS für A–F als Gesamtpaket, weil mehrere D-Matrixzellen KANON-†WT als committed erscheinen lassen.
- **Einzige geschriebene Datei:** `.mece/tool-audit-cell-G-verification.md`
- **Modus/Grenzen:** Keine Builds/Tests/Installs/Serverstarts/DB-Connects, keine Code-Edits an A–F,
  keine MASTER-Countdown-Änderung, keine Secrets. G-Stichproben ausschließlich:
  `ls`, `command -v`, `git ls-tree/show/status` (lesend), `grep` (lesend), `package.json`-Versionsfelder
  gelesen (FS, keine Ausführung). G-Spots sind **keine** Funktionstests und werden unten als solche markiert.
- **Gelesene Zellen:** A (543 Z.), B (263 Z.), C (114 Z.), D (188 Z.), E (80 Z.), F (114 Z.) — vollständig.

## 0. Rollen der Zellen im Gesamtbeweis (wer belegt welche Spalte)

| Zelle | Belegt primär | Belegt NICHT / nur indirekt | Qualität der Trennung committed vs. †WT |
|---|---|---|---|
| A | Provenienz-Rahmen für Spalte „Quellcode": welcher Ref/Checkout existieren physisch (78 Branches, 46 WT, dirty 299/183) | Tool-Inhalte (keine Adapter-/Runtime-Aussage pro Tool) | **vorbildlich** (L1 `committed-on-branch` / L2 `untracked-dirty-only` / L3 `prunable-ref-only`, A §5) |
| B | Spalte 1 Quellcode + Spalte 3 Adapter (MAIN-WT zweigeteilt vs. 905-committed per `ls-tree/show/hash-object`) | Laufzeit (explizit ausgeschlossen, B §6) | gut; eine unsichere Stelle (Ü6) |
| C | Spalte 2 Installierte Runtime (Host `linux-penguin`, PATH-Binaries + Root-`node_modules`-FS) | Subpaket-`node_modules`, externe Services, DB-Server-Liveness, HF-Binaries (nicht im Checklist-Set) | sauber host-gescoped; Überschrift Ü1 übergeneralisiert |
| D | Spalten 4 Backend / 5 Frontend / 6 Onboarding (MAIN + KANON, †WT-Markierung) | Laufzeitbeweis (nur Code-Trace) | Absicht sauber, Ausführung lückenhaft: FE-KANON-Zellen ohne †WT sind WT-only (W3, Ü3) |
| E | Spalte 7 Funktionstest + Spalte 8 Produktionsfreigabe (Evidence-Artefakte, OD-007) | KANON-committed-Evidence (fehlt/fast nur SYNTHESIS-Text) | prinzipiell sauber (`CONFLICTING` statt Transfer Haupt→KANON); Label-Extraktionsrisiko (Ü7) |
| F | Spalte 1 (nur committed): Cross-Branch-Delta, blob-identisch ≠ ancestor | Alles am WT vorbei (bewusst); Remote-only nur gesichtet | **vorbildlich** (committed-only + Blob-Nuance §1/§3b) |

Kurzurteil zu Schritt 2-Frage „Canvas committed vs. †WT sauber getrennt?“:
**In A und F ja, in B weitgehend ja, in D im Fließtext überwiegend ja aber in der Matrix nicht durchgehend,
in E methodisch ja (Nicht-Übertrag), in C durch Scope (Host/Root) nur teilweise.**
Die Synthese darf die A-Labels (L1/L2/L3) nicht als „von D schon erledigt“ annehmen — sie muss sie je Aussage neu vergeben.

## 1. Deckungsmatrix A–F × 8 Spalten (kompakt)

Legende: `Y` belegt · `✓neg` belegt-negativ (Zelle prüft und sagt „nicht vorhanden/nicht im Onboarding/nicht freigegeben“) ·
`~` teilbelegt/Split nach Tree (Details) · `?` fehlt/unbekannt in A–F · `⚠` belegt, aber widersprüchlich/konflikthaft.
Spalten: **S**=Quellcode · **R**=Runtime · **Ad**=Adapter · **BE**=Backend · **FE**=Frontend · **OB**=Onboarding · **FT**=Funktionstest · **PF**=Prod.-freigabe.

| Tool | S | R | Ad | BE | FE | OB | FT | PF | Kurznote (Split ist die Regel, nicht die Ausnahme) |
|---|---|---|---|---|---|---|---|---|---|
| Fastify/Prisma | Y | ~ | Y | Y | Y | ✓neg | ⚠ | ✓neg | R: C Client/FS Y, PG-Server `UNKNOWN_BLOCKED`. FT: Haupt-PASS 2026-12-13 vs. KANON TIMEOUT/Resource (E). |
| FFmpeg/ffprobe | Y | Y | Y | Y | Y | ✓neg | ⚠ | ✓neg | R=C 7.1.5 verifiziert. FT-Konflikt = STOP-/Render-Umfeld, nicht Binary selbst (E). |
| Whisper | Y | ✓neg | Y | Y | ~ | ✓neg | ? | ✓neg | R=C `whisper`+Python NOT_FOUND. FE nur indirekt (D, kein Direkt-Caller). FT: nur Fake-Binary-Unit (E), Real-Lauf fehlt. |
| Remotion | ~ | ~ | Y | ~ | ~ | ✓neg | ⚠ | ✓neg | S/BE: KANON-committed Y, MAIN-HEAD N, `my-video/` committed N (beide). R: C nur Root; G-Spot MAIN-WT `my-video/node_modules` Y / KANON-WT N. FE committed N, †WT Y (W3). |
| HyperFrames | ~ | ? | Y | ~ | ✓neg | ✓neg | ⚠ | ✓neg | S: nur KANON. R: C lässt `hyperframes/bwrap/prlimit` aus; G-Spot: Binary NOT_FOUND, bwrap/prlimit vorhanden (Versionen ungelaufen). BE committed `DEFINED_NOT_CALLED`, Route nur †WT (W2). |
| Agnes | ~ | ? | Y | ~ | ~ | ✓neg | ~ | ✓neg | R: externer Python-Service nicht im Tree (B), von keiner Zelle geprüft. BE KANON-committed Y (G-Spot 9 Routen-Treffer `905:src/index.ts`). FE MAIN-†WT Y / KANON nur Status-Poll. FT nur Mock (E). |
| ClipForge | ~ | ? | ~ | ~ | ~ | ✓neg | ~ | ✓neg | Zwei inkompatible Generationen (B W-1). R: externer Server (`127.0.0.1:3000`/Render) von keiner Zelle sondiert. KANON-FE `SURFACED_DEAD` (D). FT nur Mock-Fetch (E). |
| Ollama | Y | ~ | ~ | Y | ~ | Y | ⚠ | ✓neg | R lokal ✓neg (C), Cloud-Runtime `?` (kein Probe in A–F; E: 402/Paid/`NOT_MEASURED`). Ad: Gateway-Free-Pfad Y, aber `big-pickle` in `chat-providers.ts:27` beide Trees (G-Spot) — Free-only-Geltung offen (W5). |
| Browser-Gateway | Y | ~ | Y | Y | Y | ✓neg | ⚠ | ✓neg | R: Chromium Y (C), Host-Liveness/Multi-Revision-Cache nur `PRESENT_UNVERIFIED`. FT: Haupt-PASS vs. Sprint-03-HIGH/Sprint-04-nur-mitigiert (E). |
| Playwright | Y | ~ | Y | ~ | ~ | ✓neg | ⚠ | ✓neg | R: Root/CLI NOT_FOUND (C), Cache `PRESENT_UNVERIFIED`; Subpaket `browser-runtime-host/node_modules/playwright` 1.65.1 FS in beiden WT (G-Spot) — Ausführung unbelegt. BE nur indirekt über Host. |
| Publishing | Y | ? | Y | Y | ~ | Y | ~ | ✓neg | R: Plattform-Tokens/Live-Post in keiner Zelle belegt (E: `externalLiveVerification:"none"`). FE: Prozess-Caller fehlt beidseitig (D). FT=Mock-501/503-Schutzverhalten (E-Adjudikation). |
| Financial | ~ | ~ | Y | ~ | ~ | ✓neg | ~ | ✓neg | S: KANON-committed Y, MAIN-HEAD N/WT-byte-gleich (B/F). BE KANON-committed teilweise (G-Spot 3 Treffer `api/finance\|financial` in `905:src/index.ts`), erweiterte Routen †WT. FE KANON committed **N** (G-Spot 0 Treffer in `905:public/app.js` vs. 13 im WT) — D-Zelle irreführend (W3). FT lokal Haupt (E). |
| Voice/TTS | ✓neg | ✓neg | ✓neg | ✓neg | ~ | ✓neg | ? | ✓neg | Lokal NO_SOURCE/NO_BACKEND (B/D), TTS-Binaries NOT_FOUND (C). FE nur über ClipForge-Studio (MAIN-†WT wired / KANON tot, D). FT: Audio-Test skippt ohne Fixture (E). |
| Skills | ~ | ~ | ~ | Y | Y | Y | ~ | ✓neg | S/Ad disjunkt: Core-Registry committed beidseitig (B/D), WT-Simulated-Lib MAIN-only (B), KANON-HF/Agnes-Libs committed (B/F). R=`skill-runtime.ts`-Code Y, ausgeführte Runtime nur via E-Unit (Haupt). W6. |
| MCP / REA | ~ | ? | ~ | ~ | ~ | ~ | ~ | ✓neg | **Split nötig (W10):** MCP S/Ad/BE/FE/OB belegt (B/D/E-lokal). REA: S ✓neg im Repo (B), aber R/BE/FE/OB in A–F **nicht auditiert** (C prüft kein REA-Deploy; D deckt generisches MCP/Browser-MCP, nicht REA als Server). FT: MCP lokal, REA NO_TESTS (E). |
| GitHub / Vercel | ~ | Y | ~ | ✓neg | ✓neg | ✓neg | ~ | ✓neg | **Split nötig:** GitHub S=CI-Workflows Y (B), App-Ad/BE/FE ✓neg (D); R=`gh` 2.46.0 Y (C) ≠ Integration. Vercel S=nur Rewrite-Config (B, divergenter Host W-5/B), R=CLI 68.2.0 Y (C) ≠ Integration; FT GitHub=alte SHAs (E), Vercel=? (E NO_TESTS). |
| Docker | ~ | ✓neg | ~ | ? | ? | ? | ? | ~ | S/Ad nur WT-Entwurf (B: `docker-compose.agnes.yml`, `PREPARED_NOT_PROVISIONED`), KANON/HEAD ✓neg. R ✓neg (C NOT_FOUND). **BE/FE/OB/FT von D/E gar nicht abgedeckt** (Grep in D/E = 0 Treffer) — Lücke, nicht Beleg. PF nur implizit negativ über B/OD. |

Spalten-Summary (qualitativ, ohne Scheinpräzision):
- **PF (Spalte 8) ist die einzige durchgehend belegte Spalte:** für alle 17 Zeilen ✓neg mit OD-007/PROGRESS-Ankern (E) — einstimmig, kein Ausreißer in A–F.
- **OB (Spalte 6) fast durchgehend belegt** (meist ✓neg; positiv nur Ollama/Publishing/Skills/MCP/Ext.-Provider per D §17) — Ausnahme REA/Docker `?`.
- **FT (Spalte 7) ist die schwächste Spalte:** kein einziges Tool hat einen durch A–F belegten **Real-Runtime-PASS auf dem committed Stand `905235e`**; alle PASSes sind Haupt-WT-dirty (2026-12-12/13), Mock/Fake-Binary oder SYNTHESIS-Text (E). Für Whisper/Voice/REA/Vercel fehlt selbst das.
- **R (Spalte 2) ist die zweitschwächste:** C ist host- und root-scoped; externe Services (Agnes-Python, ClipForge-Server, Ollama-Cloud, Plattform-APIs), DB-Server, Subpaket-Installationen und HF-Binaries bleiben `?`/`~` (W7).
- **S/Ad/BE/FE sind inhaltlich breit belegt, aber fast immer tree-gespalten** (KANON-committed ≠ MAIN-HEAD ≠ †WT). Eine Ein-Zeilen-Synthese ohne Tree-Attribution ist für 11/17 Zeilen falsch.

## 2. Widerspruchsliste A–F (Schwere: BLOCKER = Synthese darf so nicht formulieren / MINOR = Zählbasis/Wortlaut präzisieren)

**W1 — Publishing B-vs-D: E-Adjudikation TRÄGT. Schwere: MINOR (bedingt).**
B nennt Publishing Top-Befund „bewusster Nicht-live-Stub, 501" (B:68-70) und intern zugleich
`SOURCE+ADAPTER (bewusst nicht-live)` (B:122); D korrigiert zu „nicht reiner Stub — Live-Adapter vorhanden,
fail-closed gegated" (D:34). E adjudiziert aus Tests+Matrix (E:48-54): Default ohne Opt-in ⇒ 501, Opt-in ohne
Credentials ⇒ 503, Live-Codepfad mit injiziertem Fetch unit-getestet, kein Real-Post. G-Spot bestätigt die
Code-Existenz auf committed Stand: `git show 905235e:src/publishing-adapters.ts` → `publishYouTube:590`,
`executeLivePublishing:813`. **Urteil:** Wer E's Drei-Teil-Formulierung übernimmt, darf synthetisieren (MINOR).
Wer entweder B-Shorthand („Stub") oder D-Shorthand („Live-Adapter vorhanden") allein zitiert, erzeugt einen
BLOCKER-Fehlsatz — „vorhanden" muss bei Publishing immer mit „gated, Mock-getestet, kein Live-Nachweis (OD-006/007)" reisen.

**W2 — HyperFrames: drei Schichten werden zu einer verschmolzen. Schwere: BLOCKER.**
B „SOURCE+ADAPTER kanonisch" (B:91) + F „in KANON enthalten" (F §3a) betreffen **Dateien**;
D sagt korrekt: committed `905` = `DEFINED_NOT_CALLED` (0 Routen), Route nur †WT-KANON (D:28, D §6).
G-Spot: `905:src/index.ts` grep `hyperframes` = **0 Treffer (Exit 1)**, KANON-WT-`src/index.ts` = 18 Treffer;
`905:src/hyperframes-runtime.ts:260` verlangt Binaries inkl. `hyperframes`, G-Spot `command -v hyperframes` **Exit 1**
(C hatte das Binary gar nicht geprüft, W7). Kein Faktenwiderspruch zwischen B/F/D — aber jede Synthese-Zeile
„HyperFrames in KANON vorhanden/verdrahtet" ohne Schichtangabe ist falsch in mindestens einer Schicht.
Synthese muss ausweisen: Dateien committed Y / HTTP-Route committed N / WT-Route Y / Binary N / FE N.

**W3 — Remotion + Financial-FE: D-Matrix lässt das †WT in der KANON-FE-Spalte weg. Schwere: BLOCKER.**
D:27 Remotion KANON-FE `SURFACED_WIRED` (kein †WT) und D:35 Financial KANON-FE `SURFACED_WIRED` (kein †WT)
lesen sich wie committed-Belege. G-Spots widerlegen committed-FE für beide:
`git ls-tree -r 905235e -- public/studio my-video` = **leer**; `905:public/app.js` grep `api/finance|api/financial` = **0**,
KANON-WT-`public/app.js` = **13** und `git status` = ` M public/app.js`; KANON-WT `public/studio/` = `??`.
Im Fließtext ist D:67 („†WT-untracked in MAIN bzw. KANON" — mehrdeutig) und D §5 (`my-video/`-Realität) korrekter
als die Matrix. **Folge:** Für committed-Synthese gilt Remotion-FE-KANON = NO_UI, Financial-FE-KANON = NO_UI;
„nur UI-sichtbar machen" (D-Liste A) gilt nur unter der Voraussetzung, dass die WT-Overlays als Arbeitsstand
übernommen werden (Owner-Entscheid O2) — als committed-Aussage ist es eine echte Lücke.

**W4 — ClipForge: Generationen + WT-Datei im falschen Tree. Schwere: BLOCKER.**
B W-1 (B:171-176), D §8 und F §3a/§3c sind sich einig: MAIN-†WT = voller HTTP-Proxy-Adapter (178 Z.),
KANON-committed = Health-Probe + Policy/Draft/Approval ohne `index.ts`-Route (G-Spot `905:src/index.ts`
grep `clipforge` = 0). D-Voice-Zeile (D:36) und D §8 beziehen sich aber auf
`src/video/clipforge-adapter.ts:126-128` im **KANON**-Tree — diese Datei ist im KANON-WT `??` untracked
(G-Spot `git -C <KANON> status --porcelain` → `?? src/video/clipforge-adapter.ts`,
`?? src/video/provider-router.ts`, `?? public/clipforge-studio.js`), nicht Teil von 905.
Synthese „ClipForge-Adapter in KANON vorhanden" ist committed falsch und WT-richtig zugleich — BLOCKER
bis zur Generationen-Entscheidung (O4). Zusatz: `clipforge-studio.js:186` → `/api/admin/stop-status`
existiert in **beiden** Trees nicht (D §8) — der einzige in beiden Räumen tote Call ist kein Tree-Split, sondern pauschal tot.

**W5 — Ollama: Free-only-Rahmen (B/D) vs. Paid-402/`big-pickle` (E + G-Spot). Schwere: BLOCKER.**
B:99/D:31 führen Ollama als fail-closed Free-Allowlist (`free-models.json`, 10 `opencode/*-free`);
E:39 zitiert `INTEGRATION_CAPABILITY_MATRIX.md:38` „Ollama Cloud is a paid service; 402 = keine Credits"
sowie `k7.externalQuotas:"NOT_MEASURED"`. G-Spot ergänzt einen harten Faktenanker, den B/D nicht auflösen:
`big-pickle` steht in **`src/chat-providers.ts:27` im MAIN-WT und in `905235e` gleichermaßen**
(E's SYNTHESIS-Verweis „Fix nur im A-Worktree" wird damit auf committed Stand bestätigt).
Gleichzeitig ist `905:src/ollama.ts` selbst sauber free-gated (G-Spot Kopfkommentar + `isFreeModel`-Wurf).
**Urteil:** „Ollama free-only verdrahtet" gilt nur für den `ollama.ts`→Gateway-Pfad; für Chat-Provider/Cloud-Pfad
ist die Free-only-Behauptung durch A–F **nicht gedeckt** (Kostenfrage = OD-005-Gate, Owner-Entscheid O7).
Lokale Runtime bleibt davon getrennt: C NOT_FOUND ist ein Host-Befund, kein Cloud-Befund.

**W6 — Skills: „WIRED" (D) vs. disjunkte Inhaltsmengen (B W-7). Schwere: BLOCKER (Wortlaut).**
B:200-203 + B:128-130 belegen: WT ~22 Markdown-Skills (5+ identische 16-Zeilen-`LOCAL_SIMULATED_ADAPTER`-Stubs)
sind eine **andere Menge** als die KANON-HF-Bibliothek (33 Dateien, F §3a) + Agnes-Anweisung + Core-Registry.
D:37 `WIRED` beider Räume meint nur Registry/Runtime-Routen (`skill-runtime.ts`, Eval/Load) — wahr für den
**Mechanismus**, falsch gelesen für den **Inhalt**. Synthese muss trennen: Mechanismus committed Y beidseitig /
Inhalts-Libs tree-abhängig / Simulated-Stubs = kein Adapter-Code (B:128). F §5.2 (hf-03-`README.md` + Test divergent)
bleibt Owner-Entscheid O6.

**W7 — Runtime-Spalte C: Root-Scope + fehlende HF-Binaries. Schwere: BLOCKER für jede Runtime-Synthese aus C allein.**
Zwei G-Spot-Korrekturen: (1) C:80-85,103 „Remotion/Playwright NOT_FOUND im Repo" gilt nur für Root-`node_modules`;
G-Spot FS: MAIN `my-video/node_modules/@remotion/cli/package.json` = **`4.0.549`** vorhanden,
`browser-runtime-host/node_modules/playwright/package.json` = **`1.65.1`** in **beiden** WT vorhanden
(KANON-Playwright-Spot), KANON `my-video/node_modules` dagegen **fehlt** (G-Spot `ls` Exit≠0) — deckungsgleich mit D §5.
(2) C enthält **keine Zeile** zu `hyperframes/bwrap/prlimit/chromium` als HF-Manifest-Set
(Grep C-Datei = 0 Treffer, Exit 1); G-Spot: `hyperframes` Exit 1, `bwrap`/`prlimit` Exit 0 (nur `command -v`,
Versionen ungelaufen = `PRESENT_UNVERIFIED`).
**Urteil:** C belegt Runtime **auf diesem Host im Root-Scope** korrekt; als „Tool-Runtime vorhanden/nicht vorhanden"
für Remotion/Playwright/HyperFrames ist C allein unzureichend. Selbst die G-Spots beweisen nur FS-Existenz,
keine Ausführbarkeit (kein Start in G wie in C).

**W8 — E-Kategorien `TEST_EVIDENCE_OK` sind Haupt-dirty-gescoped; Extraktion ohne Scope = Überclaim. Schwere: BLOCKER (Zitatdisziplin).**
E vergibt `TEST_EVIDENCE_OK` an Agnes/ClipForge/Financial/MCP/Skills (E:37,38,43,44,45) — jeweils im selben
Tabellensatz als „nur Mock/Unit", „lokal", „Haupt-WT final2 2026-12-13" qualifiziert. Das ist in E korrekt.
Eben dieselbe Zelle belegt aber für KANON: volle Suite TIMEOUT/37-38 Fails, Typecheck/Build `BLOCKED_BY_RESOURCE`,
HF-87/87-Claim ohne Artefakt (E:32,36,59,76). **Urteil:** E's Methode (Nicht-Übertrag, `CONFLICTING`) trägt;
das Label ohne seinen Scope-Suffix („Haupt-WT dirty 2026-12-13, Mock/Unit only, kein KANON-Bezug") ist ein
BLOCKER-Überclaim in jeder Synthese.

**W9 — Gate-Terminologie: B „STUB/fail-closed" vs. D „WIRED_WITH_GATE". Schwere: MINOR.**
D definiert explizit: Gate ist kein Fehler (D:17). B markiert dieselben Pfade bei Publishing/Agnes/ClipForge
als `STUB/fail-closed` (B:97,122). Faktisch deckungsgleich (Code vorhanden, Default zu), terminologisch
gegenläufig lesbar. Synthese soll durchgängig D-Terminologie + Gate-Namen führen
(STOP/Operator/Approval/`PUBLISHING_LIVE_ADAPTERS`/`AGNES_*`/`CLIPFORGE_ENABLED`/`BROWSER_RUNTIME_URL`/Manifest)
und das Wort „Stub" nur für die Default-Antwort (501/503) verwenden, nie für den Codepfad.

**W10 — Sammelzeilen verdecken Split-Befunde: MCP/REA und GitHub/Vercel. Schwere: BLOCKER (Tabellenform).**
Universum nennt „MCP/REA" und „GitHub/Vercel" als je eine Zeile; A–F belegen je zwei verschiedene Wahrheiten:
MCP = Repo-Code+Routen+Onboarding (B/D) mit nur lokaler FT (E); REA = kein Repo-Code (B), keine Tests (E),
Runtime von keiner Zelle auditiert (C prüft weder REA-Host noch aktive MCP-Config; B findet nur `.bak`-Dateien).
GitHub = CI-Workflows committed + historische CI-PASSes alter SHAs (B/E), App-Integration ✓neg (D);
Vercel = Rewrite-Config divergenter Hosts (B W-5) + globale CLI (C), sonst ✓neg/`?` (D/E).
Synthese muss **vier** Zeilen führen, sonst erbt REA fälschlich MCP-Belege und Vercel fälschlich GitHub-CI-Belege.

**W11 — Docker: BE/FE/OB/FT sind in D/E schlicht nicht auditiert. Schwere: MINOR.**
Grep `docker` in D+E = 0 Treffer (Exit 1). Belegt ist nur: WT-Entwurf + `PREPARED_NOT_PROVISIONED` (B:115),
Runtime NOT_FOUND (C:44-45), KANON/HEAD ohne Dockerfile/Compose (B:115, F implizit via Nichterwähnung).
Synthese darf für Docker-BE/FE/OB/FT „nicht auditiert (Lücke in D/E), Runtime negativ belegt" schreiben —
nicht „NO_BACKEND belegt". Inhaltlich ändert das nichts am Urteil „keine Docker-Runtime, kein provisionierter Stand".

**W12 — Dirty-Snapshot-Drift ist erwartet, kein Widerspruch. Schwere: MINOR.**
A Haupt 299 vor Schreiben von A (A §4.1, Snapshot-Warnung A:9-14) vs. B Haupt 300 (B:16, Δ+1 durch Parallelzellen);
KANON-WT 183 in A/B/D übereinstimmend; F reproduziert A-Branchzahlen exakt (78/27). G-Spots bestätigen die
Methode (KANON-`src/index.ts` WT 18 HF-Treffer vs. committed 0). Synthese zitiert Dirty-Zahlen nur mit
Pfad + Befehl + Zeitpunkt (A §6.2.7) und markiert 51/71/44/36 (SYNTHESIS-alt) als überholt (A §4.2, §6.1.4).

## 3. Überclaims (Stelle + Zelldatei + Fundstelle + G-Urteil)

- **Ü1 — C:102-104 (Überschriften).** „Remotion im Repo nicht installiert" / „Playwright-Paket fehlt trotz Cache"
  übergeneralisiert den Root-Scope der Tabelle (C:71-88 selbst ist korrekt gescoped). G-Spot: Subpaket-FS vorhanden
  (s. W7). **G-Urteil:** Tabellenbefund haltbar, Überschrift als Synthese-Zitat unbrauchbar.
- **Ü2 — C Tabellen-Abwesenheit (implizit).** Kein Eintrag zu `hyperframes/bwrap/prlimit` (Gesamtdatei, Grep 0).
  Leser schließt „geprüft/nicht gefunden"; tatsächlich ungeprüft in C. G-Spot dreht das Ergebnis je Binary andersherum
  (`hyperframes` NOT_FOUND, `bwrap`/`prlimit` vorhanden). **G-Urteil:** Hebt die R-Spalte für HyperFrames auf `?` (A–F).
- **Ü3 — D:27 (Remotion KANON-FE) und D:35 (Financial KANON-FE).** `SURFACED_WIRED` ohne †WT in der Matrix;
  committed FE = NO_UI (G-Spots W3). **G-Urteil:** Matrix-Überclaim durch fehlendes Dagger; Fließtext D:67/D §13
  (Finance-View „verdrahtet") meint den WT-Stand und muss als †WT zitiert werden.
- **Ü4 — D:37 + D §15 (Skills `WIRED` beidseitig ohne Inhalts-Split).** Siehe W6. **G-Urteil:** Mechanismus-Aussage
  wahr, Inhalts-Lesart („Skills vorhanden = die WT-Skills") unbelegt/falsch für KANON-committed.
- **Ü5 — D:33 (Playwright „kein fehlender Adapter im Tree").** Quellcode-Adapter (Host-`server.mjs`) existiert (B:108/D:99),
  aber Ausführbarkeit/Host-Liveness ist in A–F unbelegt (C-Cache `PRESENT_UNVERIFIED`, kein Launch-Beleg;
  G-Spot nur `package.json`-Version 1.65.1 gelesen). **G-Urteil:** Satz nur mit Source-Qualifier zitierbar.
- **Ü6 — B:101 (Chat-Provider).** Selbstunsichere Passage („committed `M?` — … nicht im Diff geführt ⇒ committed gleich")
  endet in Kategorie `SOURCE+ADAPTER`. Die behauptete committed-Gleichheit ist aus B's eigenem Evidence-Satz nicht
  ableitbar, und der `big-pickle`-Befund (G-Spot beide Trees) fehlt in B ganz. **G-Urteil:** Zeile nur als
  „unklar/divergent" in Synthese übernehmen, nicht als Gleichheitsbeweis (Teil von W5).
- **Ü7 — E Kategorielabels (E:37 Agnes, E:38 ClipForge, E:43 Financial, E:44 Skills, E:45 MCP).** `TEST_EVIDENCE_OK`
  ohne Scope-Suffix überliest Mock-Only/Haupt-Bindung/Datum. **G-Urteil:** Kein Fehler in E bei Vollzitat der Zeile;
  jede Label-Extraktion in der Synthese ist ein Überclaim (W8).
- **Ü8 — F:49 (Remotion-Bullet §3a).** Listet nur Backend-Dateien ∈KANON; `my-video/`-Fehlen steht erst in §3c
  (`f7bc064`-only-tree). **G-Urteil:** Bullet-Extraktion „Remotion in KANON vorhanden" = überzogen;
  F ist im Gesamtlesen korrekt, die Bullet-Form lädt zur Verkürzung ein.
- **Ü9 — B:91 (HyperFrames `SOURCE+ADAPTER`).** Adapter-Code spawnt ein Binary, das auf diesem Host per G-Spot
  `command -v` **nicht gefunden** wird; B selbst schränkt mit „extern-binär-abhängig" + Blocker B-3 (B:229-231) ein.
  **G-Urteil:** qualified korrekt; Synthese darf daraus nie „Adapter lauffähig" machen.
- **Ü10 — E:32/Rahmen („178/178 PASS") als Fastify/Prisma-„Erfolg".** E markiert die Zeile selbst `CONFLICTING`
  (Haupt-dirty ≠ 905, KANON resource-blocked). **G-Urteil:** Wer nur „178/178 PASS" zitiert, begeht den Überclaim,
  den E gerade verhindert — hier als solider Negativ-Anker behalten, nicht als Fehler von E gewertet.

Keine weiteren unbelegten „funktioniert/vorhanden"-Behauptungen in A/B/D/F gefunden, die nicht bereits durch
W1–W12/Ü1–Ü10 abgedeckt wären. Umgekehrt sind die dokumentierten Negativbefunde (Whisper-Binary, lokale TTS,
Docker-Runtime, REA-im-Repo, Vercel-App) in B/C/D/E konsistent und durch G-Spots (Whisper `command -v` Exit 1,
Browser-Cache-Listing) nicht widerlegt.

## 4. Root-Ursachen-Urteil (nur aus belegten Zellen + G-Spots; Bezugsstand: KANON-committed `905235e`, WT nur als benannte Abweichung)

Zählbasis: 19 Sub-Tools (Universum 17 Zeilen gesplittet: MCP≠REA, GitHub≠Vercel). Primärkategorie je Sub-Tool:

| Primärkategorie | Anzahl | Sub-Tools | Begründung (belegte Zellen) |
|---|---|---|---|
| **Nur UI nötig** (Backend+Adapter committed verdrahtet, FE fehlt) | **2** | Agnes (KANON), Financial (KANON-committed-FE fehlt, W3) | D §7/§13 + G-Spots (Agnes-Routen committed Y; Finance-FE committed N). Sekundäranteile: Publishing-Prozess-Caller (D §12), Ollama-Direkt-Endpoint (D §9, kosmetisch/indirekt schon surfaced). |
| **Gated verdrahtet** (kein Fehler; STOP/Auth/Approval/Config/Budget) | **8** | Fastify/Prisma, FFmpeg, Whisper*, Ollama†, Browser-Gateway, Playwright, Publishing, MCP | D-Matrix durchgehend `WIRED(_WITH_GATE)` + Surfaced. *Whisper: Codepfad gated, aber Binary/Modell auf Host NOT_FOUND (C) = externe Runtime-Arbeit, keine Code-Arbeit. †Ollama: nur Gateway-Pfad; Cloud/`big-pickle` offen (W5). |
| **Echtes Integrationsarbeit fehlt** (Backend/Adapter/Runtime committed fehlt) | **6** | Remotion (`my-video/` self-containment), HyperFrames (Route+Binary+FE), Voice/TTS lokal (Engine), GitHub-App, Vercel-App, Docker (provisioning) | B/D/F je Tool + C-Runtime-Negativ (Docker) / G-Binary-Spot (HF). GitHub/Vercel/Docker nur „echte Arbeit", falls das Feature gewollt ist — A–F belegen Abwesenheit, keinen Bedarf. |
| **Tot** (UI vorhanden, passende Backend-Route committed fehlt) | **1** | ClipForge in KANON (Studio `SURFACED_DEAD`, Render-†WT stets 503) | D §8 + G-Spots W4. (Voice/TTS lokal ebenfalls ohne Engine, primär aber als „echte Arbeit" gezählt — UI existiert nur als ClipForge-Abhängigkeit.) |
| **Verdrahtet vorhanden** (kein Gate- primär, Inhalts-Entscheid offen) | **1** | Skills (Mechanismus) | D §15 WIRED beidseitig; Inhaltsmengen-Entscheid O6 (W6). |
| **Unbekannt** | **1** | REA (als Server/Runtime) | Repo-Negativ belegt (B/E), Deploy/Runtime in A–F nicht auditiert (W10). |

**Antwort auf die Leitfrage:** Das Gesamtbild ist **nicht** „viele Tools machen nur UI-sichtbar".
Belegt ist das Gegenteil in der Mehrheit: 8/19 sind verdrahtet-gated (Arbeit = Berechtigungen/Config/Runtime-Nachweis,
nicht UI), 7/19 brauchen echte Integrationsarbeit oder sind tot (Remotion-Self-Containment, HF-Route+Binary,
lokale TTS, ClipForge-Generation, optionale App-Integrationen), nur **2/19 primär „nur UI"** (+2 Sekundäranteile).
Die dominante Ursache ist nicht fehlende Oberfläche, sondern **Schicht-Vermischung**:
committed-Dateien (F/B) ≠ committed-Routen (D) ≠ †WT-Overlays (D/A) ≠ installierte/externe Runtime (C-Lücken)
≠ Mock-Tests (E). Wer eine Schicht mit der nächsten verwechselt, erzeugt den falschen Eindruck von Reife —
das ist der rote Faden aller BLOCKER W2–W8.

Zweite Ursache (E_honest): Selbst wo alle Schichten bis Backend/FE stimmen (Fastify/Prisma, Browser-Gateway),
fehlt der **KANON-committed Real-Runtime-Nachweis** (Ressourcen-TIMEOUT/OOM auf diesem Host, C: 2 Kerne/≈1,3 GB
available/0 Swap als unabhängige Stütze). Das ist ein Evidence-/Umgebungsproblem, kein Codebefund — A–F beweisen
es, lösen es aber auftragsgemäß nicht.

## 5. Reparatur-Empfehlungen für die Parent-Synthese (Formulierungen, die NICHT überbelegen) + Owner-Entscheidungen

### 5.1 Verbindliche Zitierform (jede Tool-Aussage)
`[Tool] — [Tree: KANON-committed 905235e | MAIN-HEAD 5e8f8a4 | †WT <Pfad>] — [Spalte] — [Evidence: Datei:Zeile / Version / Exit] — [Datum]`.
Ohne Tree-Attribution keine „vorhanden/verdrahtet/funktioniert"-Aussage. Dirty-Zahlen nur mit Pfad+Befehl+Zeitpunkt (A).

### 5.2 Vorgefertigte, belegbare Sätze (zur Übernahme)
- **Publishing:** „Gated Live-Adapter-Codepfad committed vorhanden (`905:src/publishing-adapters.ts:813`),
  default 501 ohne Opt-in / 503 mit Opt-in ohne Credentials, unit-getestet mit Mock-Fetch (Haupt-WT 2026-12-13);
  kein belegter Plattform-Post; Betrieb durch OD-006/OD-007 nicht freigegeben." (E:48-54 + G-Spot)
- **HyperFrames:** „8 Adapter-Dateien committed in KANON 905 vorhanden; HTTP-Route in 905 **nicht** vorhanden
  (grep 0), nur im KANON-WT-Overlay verdrahtet; `hyperframes`-Binary auf Audit-Host per `command -v` nicht gefunden
  (Exit 1); Render-FE fehlt beidseitig; 87/87-Claim ohne Evidence-Artefakt unbelegt (G6 BLOCKED)." (B/D/E/F + G-Spots)
- **Remotion:** „Backend-Routen committed in KANON vorhanden, MAIN-HEAD ohne Routen; allowlistetes Projekt
  `my-video/` in keinem HEAD-Tree committed (nur WT-untracked, KANON-WT ohne `node_modules`, MAIN-WT mit
  `@remotion/cli 4.0.549` FS); Studio-FE committed **nicht** vorhanden, nur †WT; Langrender-Evidence widersprüchlich
  (300f ok vs. fail, gleiches Verzeichnis)."
- **Runtime (generisch):** „FS-präsent (`package.json` gelesen) ≠ ausführbar ≠ gelaufen." + je Tool Host-Scope nennen
  (C = linux-penguin Root; Subpakete nur MAIN/KANON-WT-FS per G-Spot).
- **Funktionstest (generisch):** „`TEST_EVIDENCE_OK` nur mit Suffix ‚Haupt-WT dirty, 2026-12-13 final2, Mock/Unit only‘
  zitieren. Für `905235e`-committed ist kein Real-Runtime-PASS durch A–F belegt."
- **Produktion (ein Satz für alle Tools):** „Produktionsfreigabe: für kein Tool belegt (OD-007
  `NOT_APPROVED_FOR_EXECUTION`, `productionRelease:false`, STOP aktiv); Default überall `PROD_NOT_RELEASED`." (E:15-24)
- **ClipForge:** „Zwei Generationen, keine führende erklärt: MAIN-†WT Proxy-Adapter (127.0.0.1:3000) vs.
  KANON-committed Health/Policy ohne Route; KANON-Studio-UI ruft nicht existierende Routen (`SURFACED_DEAD`);
  Real-Server nirgends sondiert."
- **Ollama:** „`ollama.ts`→Gateway-Free-Pfad code-seitig fail-closed belegt; lokale Ollama-Runtime NOT_FOUND (Host);
  Cloud-Pfad Kosten/402/`NOT_MEASURED` offen (OD-005); `big-pickle` in `chat-providers.ts:27` in beiden Trees —
  Free-only-Geltung für Chat-Pfad **unbelegt**."
- **Docker:** „Nur WT-Entwurf + `PREPARED_NOT_PROVISIONED` (B); Runtime NOT_FOUND (C); BE/FE/OB/FT in D/E nicht auditiert."

### 5.3 Owner-Entscheidungen (keine Code-Fixes in G; Reihenfolge = Abhängigkeit)
- **O1 Kanon-Name:** genau einen Ref-Namen für `905235e` festlegen (A §6.2.1) — Voraussetzung jeder Tree-Attribution.
- **O2 WT-Overlays:** KANON-`index.ts` (+2490) / MAIN-Overlays (Remotion/Agnes/ClipForge) übernehmen oder verwerfen (D B-D1);
  davor Dirty-Snapshots pfadgenau einfrieren, HF02-b395-Staged-Index (6× `M `) zuerst sichern (A §4.3/§6.2.2).
  Betrifft direkt W2/W3/W4 (HF-Route, Remotion-/Finance-FE).
- **O3 Remotion:** `my-video/` committed führen (inkl. Dep-Pinning jenseits WT-`node_modules`) oder Renderpfad als
  bekannten Stub führen (B-1/D B-D3). Ohne O3 bleibt „KANON-Remotion" nicht reproduzierbar.
- **O4 ClipForge-Generation:** Proxy-Adapter vs. Health/Policy als führend erklären (B-2/D B-D2), sonst bleibt
  die Studio-UI in genau einem Tree tot.
- **O5 HyperFrames-Binary + Lizenz:** Provisionierung/Pinning von `hyperframes` (auf Host aktuell NOT_FOUND) sowie
  G3-GSAP-Lizenz (E) — externe Runtime-/Rechtsfrage, keine Codefrage.
- **O6 Skills-Inhalt:** WT-Simulated-Lib vs. KANON-HF-Lib als Inhaltsstand; hf-03-`README.md`/Test (F §5.2).
- **O7 Ollama-Kosten:** Paid-Cloud-Pfad unter OD-005 (free-only) entscheiden oder abkoppeln; `big-pickle`-Pfad
  (`chat-providers.ts:27`, beide Trees) explizit einordnen. Unbekannte Kosten ⇒ Block (kein Live-Versuch in der Synthese andeuten).
- **O8 Varianten-Sichtung (kein Rebuild):** `f7bc064`-Cluster (`my-video`/ClipForge-Studio/Budget, inkl. Artefakt-Bereinigung),
  phase-l-Pfade (`download.*`, `data-export.ts`), frontend-design-Stände, password-recovery (F §5.7–5.9) — je separat freigeben.
- **O9 Optionale Integrationen:** GitHub-App/Vercel/Docker/REA-Server **wollen oder nicht** — A–F belegen nur Abwesenheit;
  Provisionierung wäre externe Infra (Approval-Gates), nicht „UI-Arbeit".
- **Nicht zur Disposition in dieser Synthese:** STOP aktiv + OD-007 ohne separate Owner-Freigabe nach voller technischer
  Abnahme (E) — keine Formulierung darf Gate-Aufhebung oder Prod.-Nähe implizieren.

## 6. Blocker-Liste (für die Synthese, nicht für diesen Audit)

1. **Synthese-BLOCKER (Formulierung):** W2 (HF-Schichten), W3 (Remotion/Finance-FE-†WT), W4 (ClipForge),
   W5 (Ollama/`big-pickle`), W6 (Skills-Mengen), W7 (Runtime-C allein), W8 (E-Label-Scope), W10 (Sammelzeilen-Split).
   — jeweils durch §5.2-Sätze auflösbar, ohne neue Tests.
2. **Deckungs-BLOCKER (Inhalt):** Docker BE/FE/OB/FT und REA-Runtime sind in A–F **unbelegt** (`?`, W10/W11).
   Parent muss sie als „nicht auditiert" führen oder eine Folgezelle beauftragen; stillschweigende
   Negativ-Behauptung wäre selbst ein Überclaim.
3. **Kein Audit-BLOCKER für G:** Alle 5 Prüfschritte durchführbar; keine Secrets gelesen; keine Countdown-Änderung.

## 7. G-Evidence (read-only ausgeführt)

| # | Nachweis | Befehl (lesend) | Ergebnis |
|---|---|---|---|
| G1 | HF-Binaries (C-Lücke) | `command -v hyperframes/bwrap/prlimit` | `hyperframes` Exit 1; `bwrap` Exit 0 (`/usr/bin/bwrap`); `prlimit` Exit 0 (`/usr/bin/prlimit`); Versionen ungelaufen |
| G2 | Remotion-Subpaket FS | `ls my-video/node_modules/@remotion/cli` (MAIN) · `ls …/orchestrator…/my-video/node_modules` (KANON) · `grep version` der `package.json` | MAIN vorhanden `4.0.549`; KANON fehlt lt. `ls`-Fehlermeldung |
| G3 | Playwright-Subpaket FS | `ls browser-runtime-host/node_modules/playwright` beide WT + Versions-Grep | vorhanden beidseitig, `1.65.1` (FS-Lesen, keine Ausführung) |
| G4 | Committed-Routen 905 | `git show 905235e:src/index.ts \| grep -ci hyperframes/clipforge/remotion/agnes` | HF 0 (Exit 1), CF 0 (Exit 1), Remotion 9, Agnes 43 Treffer der Musterzählung |
| G5 | Committed-FE 905 | `git ls-tree -r 905235e -- public/studio my-video` · `git show 905235e:public/app.js \| grep -c finance` | beide leer/0 |
| G6 | WT-Overlay KANON | `git -C <KANON> status --porcelain -- public/studio my-video src/index.ts src/video/clipforge-adapter.ts public/app.js` | ` M src/index.ts`, ` M public/app.js`, `?? my-video/`, `?? public/studio/`, `?? src/video/clipforge-adapter.ts` |
| G7 | Publishing committed | `git show 905235e:src/publishing-adapters.ts \| grep -n executeLivePublishing` | `:813` (+ `publishYouTube:590`) |
| G8 | HF-Runtime committed | `git show 905235e:src/hyperframes-runtime.ts \| grep -n requiredManifestBinaries` | `:260` Default-Set inkl. `hyperframes,bwrap,prlimit` |
| G9 | Finance-Routen committed | `git show 905235e:src/index.ts \| grep -c 'api/finance\|api/financial'` | 3 (Teilmenge; erweiterte Routen †WT lt. D §13) |
| G10 | `big-pickle` beide Trees | `grep -n big-pickle src/chat-providers.ts` · `git show 905235e:src/chat-providers.ts \| grep -n big-pickle` | je `:27` |
| G11 | C-Auslassungen | `grep hyperframes\|bwrap\|prlimit` in C-Datei | 0 Treffer, Exit 1 |
| G12 | D/E-Dockerloch | `grep -ni docker` in D+E | 0 Treffer, Exit 1 |
| G13 | HEAD-Negativ MAIN | `git show HEAD:src/index.ts \| grep -ci remotion\|agnes\|clipforge` · `git ls-tree HEAD -- my-video public/studio` | 0; leer |

**Ergebnis-Kopf:** Task `TOOL-AUDIT-G` · Status `PARTIAL_WITH_FINDINGS` · Datei
`.mece/tool-audit-cell-G-verification.md` · Deckung: PF/OB stark, FT am schwächsten (kein KANON-Real-PASS),
R zweitschwach (externe/Subpaket-Runtime), S/Ad/BE/FE breit aber tree-gespalten · 8 BLOCKER-Formulierungsfälle
(W2–W8, W10), 4 MINOR (W1 bedingt, W9, W11, W12), 10 Überclaims/Extraktionsrisiken (Ü1–Ü10) ·
Root: nur 2/19 primär „nur UI", 8 gated, 7 echte Arbeit/tot, 1 verdrahtet, 1 unbekannt.
**Empfohlene nächste Aktion (Parent):** Synthese strikt mit §5.1-Zitierform + §5.2-Sätzen schreiben,
Sammelzeilen splitten (W10), Docker/REA als Lücke führen, Owner-Entscheidungen O1–O9 als offene Punkte listen.
