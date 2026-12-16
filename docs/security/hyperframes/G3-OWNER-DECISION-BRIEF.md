# PHASE1-G3 — G3 License Resolution: Owner Decision Brief (MECE-Zelle P1)

- **Task-ID:** `PHASE1-G3` (Gate HF-01 · Blocker `G3-O1` GSAP; Vorgänger-Paket `HF01-G3-GSAP`)
- **Zweck:** Die GSAP-Optionen A–D aus `G3-GSAP-DECISION-PACKET.md` vollständig bewerten, die vier Nutzungsfälle getrennt einordnen und die Owner-Entscheidung vorbereiten. **Diese Zelle trifft die Entscheidung NICHT.**
- **Datum (UTC):** 2026-12-16 (Laufzeit; Detail-Evidence §10)
- **HEAD Start:** `b3954136e95a362841eaf3d4da9c629b50f21281` (Worktree `/tmp/opencode/hf-prod-engine`, Branch-Linie `feature/hf-production-engine` laut G3/G1) — ein paralleler Writer ist aktiv; zu Start bereits dirty (nicht von dieser Zelle berührt): `M src/hyperframes-render.ts`, `M src/jobs.ts`, `M tests/hyperframes-runtime.test.ts`, `M tests/jobs.test.ts`.
- **HEAD Ende:** `b3954136e95a362841eaf3d4da9c629b50f21281` (identisch zu HEAD Start; kein Commit durch diese Zelle). Paralleler Writer während der Laufzeit aktiv (u. a. neue `skills/hyperframes/**`-Dateien im Status) — von dieser Zelle unberührt.
- **Exklusive Datei dieser Zelle:** nur diese Datei. Alle Quellen wurden nur gelesen. Keine Src-Edits, kein Commit/Push, kein Webflow-Kontakt, keine kostenpflichtigen Dienste, Haupt-Checkout/PR143 unberührt.

> **Keine Rechtsberatung.** Lizenzwortlaut-Zitate sind Faktenbelege mit Fundstelle. Jede Anwendung auf UGC OS ist **[EINORDNUNG]** und ersetzt keine Rechtsprüfung. Für die Fälle (c) Softwareweitergabe und (d) Hosting mit fremden Nutzern wird in §4/§8 ausdrücklich eine **Anwalt-Option** benannt.

> **BLOCK-ZUSTAND (maßgeblich bis zur Owner-Freigabe):** `G3-O1 = OWNER_APPROVAL_REQUIRED`; **jede produktive GSAP-Nutzung bleibt blockiert**. Dieses Briefing erteilt **keine** Freigabe, kein PASS und keine Nutzungs­erlaubnis — weder für Vendor-Dateien noch für das GSAP-haltige Studio-Bundle, weder für Templates/Skills noch für nutzergelieferte GSAP-Kompositionen. Einzelheiten §8.

---

## 0. Kurzfassung für den Owner (einseitig)

**Empfehlung dieser Zelle: Option A — mit den Abgrenzungs-Auflagen dieses Briefs (§2.1, §7).** Anschluss an `G3-GSAP-DECISION-PACKET.md` §4 (Empfehlung A), mit drei Verschärfungen aus der getrennten Fallbetrachtung (§4):

1. **A deckt (a) private lokale Nutzung und (b) kommerzielle Server-Renders agenten-/codeerzeugter Kompositionen** — unter der schriftlich fixierten Produkt-Abgrenzung „kein code-freier visueller Animations-/Timeline-Builder mit GSAP-Kern". commercial/no-charge und KI-generierter Code sind im Lizenztext ausdrücklich gestützt (Fundstellen §4b).
2. **A deckt (c) Weitergabe/Kundeninstallation nur als Bestandteil der eigenen UGC-App, nicht als GSAP-Vertrieb** (Restrisiko mittel, [EINORDNUNG]); eine Auslieferung von GSAP als eigenständiges Produkt oder als kunden*wählbarer* Download ist von A **nicht** umfasst.
3. **A deckt (d) Hosting fremder Nutzer mit eigenem visuellem No-Code-Builder nicht.** Für genau dieses Feature wäre Option C (vorherige schriftliche Zustimmung) der erforderliche Schritt — oder B/D für dieses Feature. Die Grenze verläuft an der **Produktoberfläche**, nicht an der Bibliothek.

Kostenargument: Die Standard License ist eine „No Charge"-Lizenz; ein Entgelt wird hier **nicht** behauptet. Kosten entstehen bei A/D als Engineering, bei C als Prozess/Wartezeit — eine etwaige Entgeltforderung von Webflow wäre ein separater Free-only-Blocker (§2.3).

Formular: §7.2 (leer, nicht vorausgefüllt). Konsequenzen je Wahl: §7.3.

---

## 1. Beleglage (Fakten, selbst nachgeprüft)

| # | Gegenstand | Beleg (Fundstelle) | Ergebnis |
|---|---|---|---|
| 1 | Artefakt | `G1-ARTIFACT-SELECTION.md` §1–§3; Tarball-SHA256 in dieser Zelle nachgerechnet (§10) | npm `hyperframes@0.10.46`, SHA256 `7c80e1de…eb77` |
| 2 | Closure-Lizenzen | `G3-LICENSE-INVENTORY.md` §3; `g3-license-inventory.json` (in Zelle ausgewertet, Exit 0) | **127/127** aufgelöst: 113 permissive, 14 weak-copyleft (LGPL sharp-libvips, optional), 0 copyleft, 0 unknown |
| 3 | GSAP-Vendoring | `G3-GSAP-DECISION-PACKET.md` §2.1–§2.2; `G3-LICENSE-INVENTORY.md` §4.1/§4.6 | 6 Vendor-Dateien (`gsap@3.14.2` + `gsap@3.15.0`, je `gsap/CustomEase/MotionPathPlugin.min.js`) + GSAP einkompiliert im Studio-Bundle `dist/studio/assets/index-BHsxQUtc.js` (3 Banner 3.15.0) |
| 4 | Sonstiges vendored | `G3-LICENSE-INVENTORY.md` §4.2–§4.6 | mediabunny 1.66.0 **MPL-2.0** im Studio-Bundle (70 Banner, G3-O2); sharp-libvips **LGPL-3.0-or-later** optional (G3-O3, 10 Plattformpakete); 3 Font-Familien **OFL-1.1** mit Texten (G3-O7-Kontext); 19 Pixabay-SFX mit `CREDITS.md` (G3-O4); Root-`LICENSE`/NOTICE fehlt im Tarball (G3-O5) |
| 5 | Geschwister-Blocker | `G3-LICENSE-INVENTORY.md` §8–§9 | G3 **BLOCKED** insgesamt; diese Zelle entscheidet nur **G3-O1 (GSAP)**. O2–O8 bleiben unberührt (§6) |

**Lizenztext-Beilage (maßgebliche Zitatquelle dieses Briefs):** `GSAP-STANDARD-LICENSE.txt`, SHA256 `5f6259b38053c894d2370b8683f4d817a627d036a83cad3758cfad7d9dc0e293` (in Zelle nachgerechnet), Provenienz-Kopf L1–L9, Lizenztext ab L10. Effective date 2025-04-30 (L62), last modified 2025-05-30 (L64), Copyright © 2025 Webflow (L66). Die Datei-Header der Vendor-Dateien nennen dagegen „GreenSock" (`G3-GSAP-DECISION-PACKET.md` §2.1, §3) — Benennungsdifferenz unaufgelöst; bei Option C ist der Ansprechpartner aus dem Volltext (Webflow) maßgeblich.

### 1.1 GSAP-Karte im Artefakt (aus Packet §2, von dieser Zelle per Dist-Grep ergänzt, §3.1)

- **Vendor:** 6 Dateien, kein SPDX, kein Volltext im Tarball, kein „bonus"/„Club"-Markierung (Packet §2.1).
- **Studio:** GSAP 3.15.0 einkompiliert (Banner GSAP/CSSPlugin/paths), `CustomEase`/`MotionPathPlugin` als Code-Strings ohne eigenen Banner (Packet §2.2). Wer die Studio-UI mitliefert, verbreitet GSAP — auch wenn `dist/vendor` entfernt wird.
- **Renderpfad (Packet §2.3):** Producer lädt Vendor-GSAP nicht wegen eines Adapters, sondern weil Komposition/Template eine jsdelivr-GSAP-`<script src>` trägt (Generiertes Template injiziert `GSAP_CDN` selbst; 13 `caption-skin.html` referenzieren `gsap@3.14.2` hart). `bundledScript()`/`inlineExternalScripts` liest zuerst lokal Vendor-Bytes, fällt sonst auf Netzwerk-Download zurück; Capture-Intercept beantwortet CDN-Anfragen aus dem Vendor (`serveBundledGsap`).
- **Browser-Runtime:** keine GSAP-Library, wohl aber Behandlungscode (MotionPath-URL-Ableitung, eigener CustomEase-Parser `__hfCustomEaseInstalled`, `deterministicAdapters` inkl. GSAP neben anderen; GSAP-Adapter wird beim Seek übersprungen, wenn keine `capturedTimeline` existiert) (Packet §2.3, letzte Zeilen).
- **Entfernbarkeit (Packet §2.4, H1–H5):** Vendor wird nirgends statisch importiert; alle Lesepfade null-tolerant. Probe ohne Vendor/Studio: CLI `--help` Exit 0; `render --help` Exit 1 in beiden Varianten identisch (`Cannot find package 'hono'`, Tarball ohne `node_modules`) — für `render` nicht aussagekräftig. **H1–H5 sind Hypothesen bis zum G6-Smoke mit installierten Deps** (§3.1).

### 1.2 UGC-eigener Renderpfad (Repo-Lektüre zum Lesezeitpunkt; paralleler Writer aktiv)

| Datei | Befund |
|---|---|
| `src/hyperframes-runtime.ts` | Fail-closed: Manifest-Gate (Z.195–213), gepinnte Binaries (Z.215–232), Sandbox `allowNetwork:false` (Z.242–252), Governance/STOP-Callbacks. `safeEnv()` (Z.76–89) setzt **kein** `HYPERFRAMES_GSAP_VENDOR_DIR`; `pinnedRuntimeEnv()` (Z.91–100) reicht nur Browser-/FFmpeg-Pfade durch. **Es gibt zum Lesezeitpunkt keine GSAP-Vendor-Pinung im UGC-Runtime** — der Upstream-Producer würde auf sein Default-Vendor-Verzeichnis (`<dist>/vendor/npm/gsap@3.15.0/dist`, Packet §2.3) zurückfallen. |
| `src/hyperframes-freeonly-guard.ts` | `scanHtmlForRemoteRefs()` blockiert Remote-Refs in Attributen/CSS/`fetch`/dynamischem Import (Z.40–83); `data:` ist erlaubt, `https:` → `ATTR_SRC_HTTPS` u. a. blockiert. Folge: Eine Komposition mit jsdelivr-GSAP-`src` (Upstream-Template-Default, Packet §2.3) würde vom UGC-Runtime **vor** dem Spawn mit `REMOTE_REF_IN_HTML` abgewiesen (Runtime Z.169–178). Der Inline-Vendor-Pfad des Producers wird durch diesen Scan nicht erreicht, solange das GSAP-Skript als Remote-Ref in der Eingabe-HTML steht. |
| `src/hyperframes-contract.ts` | `buildHyperframesCommand()` fixiert Args ohne Shell; kein GSAP-/Vendor-Bezug (Grep Exit 1, s. §10). |
| `src/render-pipeline-contracts.ts` | HF-04-Verträge: `AnimationSchema` Typen `fade/slide/scale/rotate/custom` (Z.48) — `custom` ist ein Escape-Hatch ohne GSAP-Semantik; `SkillManifestSchema` verlangt `license` (Z.136) und `dependencies` (Z.137). Keine GSAP-Capability definiert (§6). |
| `src/remotion-render.ts` | Erfordert allowlistetes Projekt `my-video` (Z.42–43, Z.66–72) und CLI unter `my-video/node_modules/@remotion/cli/…` (Z.288). **In diesem Worktree existiert `my-video/` nicht; Root-`package.json`/`package-lock.json` enthalten 0 Remotion-/GSAP-Einträge** (eigene Prüfung, §10) — der Remotion-Pfad ist hier nicht provisioniert (§3.2). |
| `src/video/clipforge.ts`, `src/video/agnes.ts` | Kein GSAP-Bezug (Grep 0 Treffer in den geprüften Dateien); ClipForge nur Health-Probe mit `productionEnabled:false` (clipforge.ts Z.6–9), Agnes nur Prompt-Formular mit `freeOnly:true`, `liveVerified:false` (agnes.ts Z.4–8). Von GSAP-Entscheid unberührt, aber kein Ersatz für HyperFrames-Kompositions-Render (§5). |

---

## 2. Optionen A–D

Quellenbasis aller vier Optionen: `G3-GSAP-DECISION-PACKET.md` §4. Die Zeilen „Lizenzfolgen" zitieren die Beilage; „[EINORDNUNG]" markiert Folgerungen.

### 2.1 Option A — Standard License akzeptieren und dokumentieren

**Inhalt:** Owner stellt protokollarisch fest: (1) GSAP nur als Render-Library für code-/agentenerzeugte Kompositionen in der eigenen Web-App; (2) kein code-freier visueller Animations-/Timeline-Builder mit GSAP-Kern, der mit Webflow konkurriert (Produkt-Abgrenzung schriftlich); (3) Auslieferung an Kunden nur als Bestandteil der UGC-App, nicht als GSAP-Vertrieb; (4) Notices/Header unverändert, Lizenz-Beilage + THIRD-PARTY-Eintrag mitgeliefert und im Runtime-Manifest gehasht (HF02-L3) (Packet §4-A).

| Dimension | Bewertung |
|---|---|
| **Lizenzfolgen** | Grant „non-exclusive, worldwide license to use, reproduce, display, and implement GSAP Products **solely for Permitted Uses**" (Beilage L26). Permitted Uses (L18): „implementation and/or use … on any website, web application, or digital interface by any person or entity (which may include, for clarity, those of companies that compete with Webflow in other areas of business)". Pflichtseite: keine Prohibited Uses ohne vorherige schriftliche Zustimmung (III, L32); keine entfernten/veränderten proprietären Hinweise (III, L36); Ownership bleibt bei Webflow (IV, L40). Bei Verstoß: Kündigung/Widerruf, Nutzung einstellen, Kopien vernichten (V, L44). Lizenzänderungen per Posting möglich, fortgesetzte Nutzung = Zustimmung; **frühere Versionen dürfen zu den bis dahin geltenden Bedingungen weiter genutzt werden** (VI, L50) — die gepinnten 3.14.2/3.15.0 haben insoweit Bestandsschutz-Schutzrichtung (Textfassung mitliefern). |
| **Technische Folgen** | Nichts bricht. Zu leisten: Vendor-Dateien (und Studio, falls mitgeliefert) unverändert hash-gepinnt in der Sandbox; `HYPERFRAMES_GSAP_VENDOR_DIR` in Sandbox/Manifest festnageln (sonst beliebige Fremd-GSAP-Pfade, Packet §6.5); UGC-seitig ist dieser Pin **noch nicht vorhanden** (§1.2) und der Remote-Scan (§1.2) muss mit dem legitimen Vendor-Inlining des Producers zusammenpassen (Eingabe läuft sonst in `REMOTE_REF_IN_HTML`); G6-Smoke 1 (GSAP offline) + Smoke 3 (MotionPath, falls Produktprofil) als Nachweis. |
| **Kosten / Freiheit** | Titel „Standard **\"No Charge\"** GSAP License" (L10); FAQ: „Commercial usage is covered under the standard license… can be used in commercial projects **at no charge**" (L60). **Kein Lizenzentgelt.** Kosten nur als Engineering (Manifest/Hashes, Notices, Produkt-Festlegung, Smokes) — klein–mittel (Packet §4-A). Freiheit: volle GSAP-Fähigkeiten (Core/CustomEase/MotionPath) bleiben nutzbar, solange die Abgrenzung eingehalten wird. |
| **Risiko bei falscher Einordnung** | **[EINORDNUNG]** Bleibt das Auslegungsrisiko zu Prohibited Uses (L20): Wird versehentlich doch ein visueller No-Code-Builder mit GSAP-Kern gebaut/ausgeliefert, ist die Richtig-Einordnung „Permitted" nicht mehr tragbar — Folge wäre Verstoß gegen L32 mit Kündigungs-/Vernichtungsfolge L44. Zusätzlich Änderungsrisiko künftiger Versionen (L50), gemildert durch Pin + Altversionen-Klausel. Das Risiko liegt an der **Produktfläche**, nicht an der Bibliotheksnutzung.** |
| **Gate-Folge** | G3-O1 → VERIFIED_PASS (mit Auflagen) ab Owner-Protokoll + HF02-L3-Nachweis; G3 gesamt erst mit O2–O8 (Packet §5.2). |

### 2.2 Option B — GSAP-Pfade aus der Runtime ausschließen

**Inhalt:** `dist/vendor/**` **und** das GSAP-haltige Studio-Bundle werden nicht provisioniert; Produkt erzwingt GSAP-freie Kompositionen (CSS/WAAPI-Adapter u. a.), Lint-Gate gegen `gsap`-CDN-Tags/`motionPath`/GSAP-Timelines (Packet §4-B).

| Dimension | Bewertung |
|---|---|
| **Lizenzfolgen** | Wer GSAP weder nutzt noch verbreitet, braucht für die ausgeschlossenen Pfade keine GSAP-Erlaubnis. **[EINORDNUNG]** Die Beweispflicht ist hart: G3-O1 entfällt nur bei **hash-belegtem Ausschluss einschließlich Studio-Bundle** — sonst ist einkompiliertes GSAP weiterhin Verbreitung (Packet §4-B, §5.2). Das Verbot des Entfernens proprietärer Hinweise (L36) betrifft nicht das *Nichtmitliefern* ganzer Pfade, wohl aber: mitgelieferter HyperFrames-Code darf nicht so „bereinigt" werden, dass Hinweise auf GSAP-Behandlung gelöscht werden — sauberer Weg ist physische Nicht-Provisionierung statt Um-/Ausschmückung. |
| **Technische Folgen** | **Bricht/Fällt aus:** alle GSAP-/MotionPath-Kompositionen; Upstream-Templates, die per Default ein GSAP-CDN-Tag emittieren (Packet §2.3); 13 `caption-skin.html`-Presets mit харter `gsap@3.14.2`-Referenz; Studio-Preview-Local-Root (`gsapLocalRoot=undefined`, CDN-Fallback); bei Netzblockade Producer-Warnung „render may fail" bzw. Stand-in-Warnung. **Bleibt:** CLI-Start/Hilfe (Probe Exit 0), mutmaßlich reine CSS/WAAPI-Kompositionen (Adapter-Namen im Runtime-Bundle belegt, §3.1; H1/H3 unbewiesen, §3.1). Das eigentliche Produkt-Gate (jede GSAP-Eintrittsstelle erkennen: Remote-Tag, lokale Datei, **Inline-GSAP**, nutzergeliefertes HTML) ist der aufwändige Teil — der UGC-Remote-Scan (§1.2) allein erkennt *kein* Inline-GSAP und kein lokales Vendor-Skript. |
| **Kosten / Freiheit** | Kein Lizenzentgelt (nichts wird lizenziert). Engineering **mittel–hoch** (Provisionierungs-Filter leicht; Produkt-/Lint-Gate + Template-/Skill-Anpassung schwer, Packet §4-B). Freiheit: Verlust der GSAP-Timeline-/MotionPath-/CustomEase-Fähigkeiten im Produktprofil; CSS/WAAPI-Qualität muss neu validiert werden. |
| **Risiko bei falscher Einordnung** | **[EINORDNUNG]** Hauptisk: falsches „GSAP-frei"-Label. Ein einziger nicht erfasster Eintrittspunkt (z. B. Inline-GSAP in nutzergeliefertem HTML, oder Producer-Netzwerk-Download trotz Vendor-Abwesenheit, Packet §2.3 Fallback) macht B lizenzrechtlich wirkungslos, obwohl die Dateiliste sauber aussieht. Deshalb: nur mit G6-Smoke 0+2 (H1/H3) **und** physischer Sandbox-Dateiliste gangbar (Packet §4-B). |
| **Gate-Folge** | G3-O1 → VERIFIED_PASS nur bei hash-belegtem Ausschluss (inkl. Studio) + G6-Smoke 0+2 PASS (Packet §5.2). |

### 2.3 Option C — Schriftliche Zustimmung einholen (Webflow/GreenSock)

**Inhalt:** Owner bittet **vor** GSAP-Auslieferung bzw. **vor** Einführung einer visuellen Builder-Oberfläche um schriftliche Bestätigung des geplanten Umfangs (serverseitiges Rendern agentenerzeugter Kompositionen, Runtime auf Kundenservern, MP4-Output). Von dieser Zelle **kein** Kontakt (keine E-Mail/Formulare) (Packet §4-C).

| Dimension | Bewertung |
|---|---|
| **Lizenzfolgen** | III (L32): „Use any GSAP Products for any Prohibited Uses **without prior written consent**" ist verboten — schriftliche Zustimmung ist der im Text vorgesehene Weg, Prohibited Uses + GSAP zu verbinden. FAQ (L58) lädt bei Unsicherheit über visuelle Tools ausdrücklich zur Kontaktaufnahme ein („feel free to contact us"). **[EINORDNUNG]** Schweigen/Absenz einer Antwort ist **keine** Zustimmung; eine erteilte Zustimmung gilt nur im wörtlich erteilten Umfang (Packet §5.2). |
| **Technische Folgen** | Technisch ändert sich nichts — bis zur Antwort bleibt jede GSAP-Auslieferung **BLOCK**. GSAP-freie Profile (B/D-Teilaspekte) können parallel vorbereitet werden; GSAP-Smokes (G6 Smoke 1/3) sind keine Rights-Frage und von der Antwort entkoppelbar (Packet §4-C). |
| **Kosten / Freiheit** | **Klein im Aufwand, groß in der Wartezeit (Packet §4-C).** Zur Gebühr wird hier **nichts behauptet**: Die ausgehend zugrunde liegende Lizenz ist „No Charge" (L10, L60). Etwaige Entgeltforderungen wären ein separater Owner-/Free-only-Entscheid — unbekannte Kosten blockieren nach den OD-Regeln; in diesem Briefing wird keine Kostenschätzung abgegeben. Freiheit nach Erteilung: nur im bestätigten Umfang. |
| **Risiko bei falscher Einordnung** | **[EINORDNUNG]** Ablehnung, Schweigen oder eingeschränkte Zustimmung (wahrscheinlichste Eintrittsrisiken). Wer während der Wartezeit GSAP ausliefert, handelt ohne die beantragte Zustimmung — das Risiko aus Option A ohne dessen Abgrenzungs-Protokoll. |
| **Gate-Folge** | Bis zum Eingang: G3-O1 = OWNER_APPROVAL_REQUIRED (pending), GSAP-Auslieferung BLOCKED; GSAP-freies Profil kann separat PASS erreichen. Nach schriftlicher Erteilung: VERIFIED_PASS im erteilten Umfang (Packet §5.2). |

### 2.4 Option D — GSAP-freie Produktlinie (Renderpfad wechseln)

**Inhalt:** Nur CSS/WAAPI (ggf. Lottie/Three/Anime/Custom — Adapterfamilie §3.1) zulassen und Templates/Skills umbauen — oder anderen Renderer ohne GSAP-Bestand wählen. HyperFrames behält die Adapter dafür; die mitgelieferten Skills/Templates sind jedoch GSAP-zentriert (Packet §4-D). Ausprägungen von D: **D1** HyperFrames mit CSS/WAAPI-only-Profil (technisch B plus Produkt-Umbau), **D2** Remotion-Pfad (§3.2 — derzeit nicht provisioniert, eigene Lizenz unbekannt), **D3** eigene Seek-Runtime ohne GSAP (Aufwandsskizze §3.3).

| Dimension | Bewertung |
|---|---|
| **Lizenzfolgen** | Bei nachgewiesen GSAP-freiem Gesamtprofil entfällt G3-O1 wie bei B (Packet §4-D). **[EINORDNUNG]** „GSAP-frei" muss für die *ausgelieferte Produktlinie* gelten, nicht nur für eine Dateiliste: Templates, Skills (HF-03), Studio und Nutzer-Kompositionen gehören zum Profil. Für D2/D3 entstehen **eigene** Lizenzfragen der Ersatzkomponenten (Remotion: im Repo **unbelegt**, §3.2) — D ist kein Freibrief, sondern ein Tausch des Lizenz-Geleits. |
| **Technische Folgen** | **Bricht:** GSAP-Timelines, MotionPath, GSAP-CustomEase (`spring/wiggle/custom/hold` Ease-Parser setzt das vorhandene `gsap`-Objekt voraus, Packet §2.3). **Bleibt/zu bauen:** CSS/WAAPI/Lottie/Three/Anime/Custom-Seek über die Runtime-Adapter bzw. eigene Seek-Schicht (§3.3). Template-/Skill-Umbau + Qualitäts-/Performance-Revalidierung auf Zielgeräten ist Pflicht, Adapter-Abdeckung je Effekt zu validieren (Packet §4-D). |
| **Kosten / Freiheit** | Engineering **hoch** (Packet §4-D) — der einzige lizenzseitige Gewinn ist Rechtssicherheit durch Abwesenheit, **nicht** Geld: Option A ist ebenfalls entgeltfrei (L10/L60). Wer D „wegen Kosten" wählt, vergleicht falsch. Freiheit: Produktprofil dauerhaft auf GSAP-freie Effekte festgelegt; spätere GSAP-Features bräuchten erneute Owner-Entscheidung. |
| **Risiko bei falscher Einordnung** | **[EINORDNUNG]** Termin-/Funktionsrisiko (Packet §4-D) plus verbliebene GSAP-Reste in Skills/Templates/Studio, die das „GSAP-frei"-Label falsch machen (gleiches Risiko wie B, aber produktionsweit). Bei D2 zusätzlich: unbekannte Remotion-Lizenz als neue Blockade (§3.2). |
| **Gate-Folge** | G3-O1 → VERIFIED_PASS wie B, mit G6-Nachweis des neuen Pfads / reduzierter Smoke-Matrix (Packet §5.2). |

### 2.5 Gegenüberstellung

| Kriterium | A: Standard akzeptieren | B: GSAP-Pfade ausschließen | C: Schriftliche Zustimmung | D: GSAP-freie Produktlinie |
|---|---|---|---|---|
| Lizenzbasis | Grant L26 für Permitted Uses L18 (+FAQ L56/L60) | Keine GSAP-Nutzung/-Verbreitung | Zustimmung i. S. d. L32; FAQ-Einladung L58 | Keine GSAP-Nutzung/-Verbreitung (Profilwechsel) |
| Entgelt | **Nein** („No Charge", L10/L60) | Nein | Nicht behauptet; Forderung = separater Free-only-Entscheid | Nein (GSAP-seitig); Ersatzlizenzen zu prüfen |
| Technischer Preis | Pinning/Notices/Smokes; Remote-Scan-Abgleich (§1.2) | Produkt-Gate + Funktionsverlust GSAP/MotionPath | Wartezeit; bis dahin BLOCK | Template-/Skill-Umbau, Revalidierung, ggf. neue Runtime |
| Zentrales Risiko [EINORDNUNG] | Produkt kippt in Prohibited Use (L20) | Falsches „GSAP-frei"-Label (Inline/User-HTML) | Ablehnung/Schweigen/Einschränkung | Rest-GSAP im Profil; D2-Lizenz unbekannt |
| G3-O1 danach | PASS mit Auflagen (+HF02-L3) | PASS (hash-belegt + Smoke 0+2) | Pending → PASS im erteilten Umfang | PASS (wie B, mit neuem G6-Nachweis) |

---

## 3. Alternativen-Untersuchung (repo-/artefaktbelegt)

### 3.1 HyperFrames ohne GSAP

**Adapterfamilie (eigene Dist-Prüfung dieser Zelle, Exit 0):** Im Extrakt `/tmp/opencode/hf01-g1-tmp/extract/package/dist/` tragen u. a. `hyperframe.runtime.iife.js` und `chunk-HCARRPAP.js` je genau einen Adapter-Namen `gsap`, `css`, `animejs`, `lottie`, `three`, `waapi` (Regex `name:"…"`; daneben u. a. `mapbox/leaflet/google-maps/maplibre/d3/typegpu/frame-source`). `createGSAPFrameAdapter` wrapt ein **übergebenes** Timeline-Objekt und importiert die GSAP-Library nicht (Packet §2.3). Die Browser-Runtime enthält **keine** GSAP-Library (Packet §2.3/§2.2); reine CSS/WAAPI-Kompositionen ohne externes GSAP-Skript erreichen die Vendor-Lesepfade nicht (Packet §2.3, letzter Absatz).

**Was bei Vendor-Entfernung bricht (Packet H1–H5, §2.4):**

| ID | Hypothese | Was das für B/D bedeutet |
|---|---|---|
| H1 | CLI-`render` startet/importiert auch ohne `dist/vendor` + `dist/studio` (alle Pfade null-tolerant) | Startnachweis steht aus (Smoke 0 mit Deps) |
| H2 | GSAP-Komposition rendert offline ohne Vendor **nicht zuverlässig** (Netzwerk-Fallback, Stand-in-Warnung, „render may fail") | GSAP-Profile sind unter B/D ohne Netz nicht lauffähig — das ist gewollt, muss aber im Produktprofil explizit ausgeschlossen sein |
| H3 | Reine CSS/WAAPI-Komposition rendert ohne Vendor/Studio wie mit | Kernannahme von B/D1 — unbewiesen bis Smoke 2 |
| H4 | Studio/Preview ohne Studio-Assets: UI 404 für `index-BHsxQUtc.js`, Preview-GSAP auf CDN-Fallback | Nur gate-relevant, falls HF-02 Studio ausliefert |
| H5 | MotionPath-Kompositionen brauchen Plugin neben Core-Datei — ohne Vendor nur via Netz/Mirror | MotionPath ist unter B/D gestrichen (Capability-Blockliste §6/§7.3) |

**G6-Smoke-Status (`G6-BENCHMARK.md`, gelesen):** Direkt-CLI-Baseline 8/9 Profile OK (Exit 0, ffprobe PASS; `1080x1920-30s` NOT_RUN). **Kein Vendor-Entfernungs-Beweis:** Die Benchmark-Fixture ist eine reine CSS-Animation (`scripts/hf-benchmark.mjs` L231–237: `animation: hf-pulse/hf-slide`, `data-composition-id="clip-anim"`) — gelaufen wurde aber mit **vollständigem** Tarball inkl. Vendor; die Läufe sind zudem **nicht strikt offline** (je ein nicht-blockierender 404, G6 §3). Paralleltest NOT_RUN, Runtime-Pfad-Probe BLOCKED (`Cannot find module 'zod'`, Exit 1, G6 §6/§9/§10). **Folgerung:** H1–H3 bleiben offen; G6 belegt CSS-Render *mit* Vendor, nicht GSAP-Freiheit *ohne* Vendor. Für eine B/D-Entscheidung ist Smoke 0+2 mit installierten Deps Pflicht-Nachweis, kein optionaler Zusatz.

### 3.2 Remotion-Pfad auf diesem Branch

| Prüfung | Ergebnis (diese Zelle) |
|---|---|
| Code-Pfad `src/remotion-render.ts` | Erfordert Projekt `my-video` (Enum Z.43, Allowlist Z.66–72), CLI `my-video/node_modules/@remotion/cli/remotion-cli.js` (Z.288), Composition braucht Props je ID (Z.157–180). Templates-Registry (`src/remotion-templates.ts`) deklariert viele Compositionen als `AVAILABLE` mit Kommentar „real composition exists in my-video". |
| Provisionierung im Worktree | **`my-video/` existiert nicht** (`git ls-files` ohne `my-video`-Einträge; nur `src/remotion-render.ts`, `src/remotion-templates.ts`, Migration, Tests). Root-`package.json`: **keine** Remotion-/GSAP-Dependency; `package-lock.json`: **0** Treffer für `remotion`/`gsap` (eigene Python-/Grep-Prüfung, Exit 0, §10). |
| GSAP-Bezug im Remotion-Code | Grep über `src/remotion-render.ts`/`src/remotion-templates.ts`: kein `gsap`-Treffer. Der Pfad ist *im gelesenen Code textuell* GSAP-frei. |
| **Remotion-Lizenz** | **Im Repo nicht belegt** (kein Paket, kein Lizenzfeld, kein Volltext) → **UNBEKANNT / NOASSERTION**. Die in der Aufgabenstellung geäußerte Erwartung „source-available mit kommerziellen Bedingungen" wird hier **nicht** als Fakt übernommen — mangels Repo-Beleg ist sie für diesen Branch unbelegt und bräuchte eine eigene Lizenz-Gate-Zelle nach Provisionierung. Eine Aussage wie „Remotion ist die freie Alternative" ist auf dieser Grundlage **unzulässig**. |

**Folgerung:** Remotion ist auf diesem Branch ein *deklarierter, nicht provisionierter* Vertragspfad. Als D2-Ausprägung ist er erst nach (i) tatsächlicher Provisionierung von `my-video` inkl. `@remotion/cli` und (ii) eigener Lizenzinventur der Remotion-Closure entscheidbar. Bis dahin: D2 = **keine belegte GSAP-freie Ausweichoption**.

### 3.3 Eigene Seek-Runtime (kein GSAP) — nur als Option-D-Skizze

**[EINORDNUNG, Aufwandsskizze ohne Implementierungsplan]** HyperFrames' nicht-GSAP-taugliche Seek-Schicht hat eine schmale Schnittstelle: Adapter mit `discover/pause/play/seek({time})` bzw. für GSAP `pause()/seek()/totalDuration()` auf einem übergebenen Timeline-Objekt (Packet §2.3; eigene Namen-Prüfung §3.1). Eine eigene Runtime müsste deterministisches Frame-Seeking für CSS/WAAPI (ggf. Lottie/Three/Anime/Custom) bereitstellen und auf die HF-04-Verträge (`AnimationSchema`: fade/slide/scale/rotate/custom, `render-pipeline-contracts.ts` Z.48) abbilden; Capture/Encode/QS-Gates (Sandbox, ffprobe) existieren im UGC-Runtime bereits als Muster (§1.2). Der Aufwand liegt nicht in der Schnittstelle, sondern in der **Parität** (Easings inkl. GSAP-`spring/wiggle/custom/hold`-Semantik, MotionPath-äquivalente Pfade, deterministische Wiederholbarkeit aller Effekte) und in der Neukalibrierung von Templates/Skills. **Einstufung: hoch** (konsistent mit Packet §4-D „hoch"). Kein Detailplan in dieser Zelle beabsichtigt.

---

## 4. Die vier Nutzungsfälle (getrennt bewertet)

Jeder Fall: Lizenzwortlaut (Beilage) + **[EINORDNUNG]** + Abdeckung durch A bzw. Umgehung durch B/D + Restrisiko (niedrig/mittel) mit Begründung. Maßgebliche Sätze: Permitted Uses L18, Prohibited Uses L20, Competitive Products L22, Grant L26, Restrictions L32/L36, Termination L44, Amendments L50, FAQ L56/L58/L60.

### (a) Private lokale Nutzung — lokale CLI-Renders auf eigenem Gerät

- **Wortlaut:** L18 deckt „use … by any person or entity"; L26 erlaubt „use, reproduce, display, and implement … solely for Permitted Uses". Keine Einschränkung auf Server/Web in L18 („any website, web application, or digital interface").
- **[EINORDNUNG]:** Lokale CLI-Renders eigener Kompositionen (kein Produkt, keine Weitergabe, keine Nutzer anderer) liegen im Kern von L18/L26. Die Prohibited-Definition L20 („tools that allow users to build visual animations without code … competes with Webflow") ist auf ein privates Werkzeug nicht anwendbar, solange es kein *Tool für andere Nutzer* ist.
- **Durch A abgedeckt?** Ja — unter den A-Auflagen (Notices erhalten L36). **Durch B/D umgangen?** Entbehrlich; B/D würden hier nur Fähigkeiten streichen.
- **Restrisiko: niedrig.** Begründung: reinste Form von L18; kein Verbreitungs-, kein Builder-Tatbestand. Unabhängig davon bleibt die *interne* Blockade §8 bestehen (kein produktiver GSAP-Einsatz vor Owner-Protokoll) — das ist ein Gate-Zustand dieser Zelle, kein Lizenzrisiko.

### (b) Kommerzielle Videoproduktion — UGC-Dienst rendert Kunden-Videos mit GSAP-Kompositionen server-seitig

- **Wortlaut:** L18 „implementation and/or use … on any website, web application, or digital interface by any person or entity (which may include … companies that compete with Webflow in other areas of business)"; L60: „Commercial usage is covered under the standard license… [formerly members-only plugins] can be used in commercial projects **at no charge**"; L56: „AI-generated code is not a 'Prohibited Use'".
- **[EINORDNUNG]:** Der Dienst rendert HTML-Kompositionen (Code, von Agenten/Entwicklern erstellt) server-seitig zu MP4, die das Produkt sind; GSAP läuft als unsichtbare Engine im Headless-Browser-Prozess der eigenen App — Kern von L18/L26. Kommerzielle Verwertung der *Videos* ist durch L60 gestützt; AI-generierter GSAP-Code durch L56. Die MP4 enthält typischerweise keinen GSAP-Code (Packet §3.4 — plausibilisiert, nicht gemessen).
- **Durch A abgedeckt?** **Ja, unter Auflagen** (Produkt-Abgrenzung §2.1, Notices L36, Pinning §1.2): Das Owner Cockpit darf **keinen** code-freien visuellen Animations-/Timeline-Builder anbieten, der wesentlich auf GSAP-Timelines beruht (Packet §3.3 Lesart A).
- **Durch B/D umgangen?** Nur um den Preis des Verzichts auf GSAP-/MotionPath-Kompositionen (Templates emittieren heute GSAP per Default, Packet §2.3).
- **Restrisiko: niedrig** (bei eingehaltener Abgrenzung), **steigt auf mittel**, sobald die Oberfläche in Richtung visueller No-Code-Gestaltung (Vorlagen-Galerie/Timeline-Editor/Motion-Presets per Klick auf GSAP-Basis) driftet — Begründung: L20/L22 („visual interface or builder similar to Webflow") sind nicht quantifiziert; die Grenze entscheidet das Produktdesign (Packet §3.3).

### (c) Softwareweitergabe — UGC-Software inkl. gebündeltem HyperFrames/GSAP an Dritte / Kundeninstallation

- **Wortlaut:** L26 erlaubt „use, **reproduce**, display, and implement GSAP Products solely for Permitted Uses". Ein separates „Redistribution/Sublicensing"-Recht nennt die Beilage **nicht**; L40 behält alle IP-Rechte Webflow vor. L36 verbietet Entfernen proprietärer Hinweise; L44 droht bei Verstoß mit Einstellung + Vernichtung aller Kopien.
- **[EINORDNUNG]:** GSAP-Dateien auf Kundenservern zu reproduzieren ist eine weitere *Reproduktion/Nutzung* (L26). Vertretbar ist die Lesart „Bestandteil der eigenen Web-App, server-seitig eingesetzt, kein GSAP-Download für die Kundschaft" = noch „implementation" in der eigenen App (L18). Nicht mehr gedeckt wäre eine Auslieferung, bei der Kunden GSAP als eigenständiges Produkt erhalten/verwerten (Packet §3.4). Der Text zieht diese Linie nicht selbst — deshalb Owner-Festlegung bzw. **Anwalt-Option** (§8).
- **Durch A abgedeckt?** **Teilweise** — nur für die „eigene App auf Kundenservern"-Lesart und nur mit Notices/Pinning. Standalone-GSAP-Vertrieb: **nein**.
- **Durch B/D umgangen?** Ja — bei hash-belegtem Ausschluss **inklusive Studio-Bundle** (§2.2) ist die Weitergabe GSAP-frei (die übrigen Backlog-Punkte O2–O8, insb. MPL/LGPL/Notices, bleiben zu erfüllen).
- **Restrisiko: mittel.** Begründung: L26-Reproduktion ist textlich gedeckt, der *Vertriebs*-Charakters der Weitergabe ist es nicht ausformuliert; bei Fehlklassifikation greift L44 (alle Kopien vernichten). Für c ist vor einer Kundeninstallation mit GSAP-Bestand eine **anwaltliche Prüfung** oder Option C (schriftliche Klärung genau dieses Umfangs) die risikomindernde Maßnahme (§8).

### (d) Hosting — fremde Nutzer laden eigene Kompositionen hoch, Plattform rendert

- **Wortlaut:** L20 „Prohibited Uses" = „implementation and/or use of GSAP Products **in tools that allow users to build visual animations without code** that encourages, induces, or materially assists in creating a solution that **competes with Webflow's visual animation building capabilities**"; L22 „Competitive Products" = „software, tool, or service that enables users to create, edit, or manage animations through a **visual interface or builder similar to Webflow**". L32: Prohibited Uses nur mit vorheriger schriftlicher Zustimmung. Dem gegenüber L56 (KI-generierter Code kein Prohibited Use) und L58 (visuelle Tools, die **nicht direkt konkurrieren**, werden gefördert; bei Unsicherheit Kontakt anbieten).
- **[EINORDNUNG]:** Entscheidend ist, *wie* fremde Nutzer ihre Kompositionen erzeugen: (i) **Code-Upload** (HTML/JS, ggf. agentengestützt) — nahe an L56/L18, GSAP bleibt Engine; (ii) **visueller No-Code-Builder** (Nutzer arrangieren Animationen per Oberfläche ohne Code) — nähert sich L20/L22 und damit dem Zustimmungsvorbehalt L32. Zusätzlich lädt die Plattform bei (i) nutzergelieferte Skripte aus — der Producer würde externe/GSAP-Skripte grundsätzlich laden/inlinen (Packet §2.3, §6.6); welche Fremdrechte in Nutzer-HTML stecken, regelt die GSAP-Lizenz nicht (Sandbox-/Produkt-Policy nötig, Packet §6.6).
- **Durch A abgedeckt?** **Nur für Variante (i) unter Auflagen** (kein visueller Builder, Skript-Policy, Notices). Für Variante (ii): **nein** — dafür ist C (vorherige schriftliche Zustimmung, L32) der vorgesehene Weg, oder das Feature unter B/D GSAP-frei zu bauen.
- **Durch B/D umgangen?** Ja für das Rendering — aber nur, wenn das Nutzer-HTML-Gate Inline-/lokales GSAP ebenso erkennt wie Remote-GSAP (§2.2-Risiko).
- **Restrisiko: mittel** (höchstes der vier Fälle, aber durch Textlage begrenzt): Begründung — L20/L22 sind weit formuliert und die FAQ lädt gerade bei visuellen Tools zur Rückfrage ein (L58); zugleich begrenzen „similar to Webflow"/„competes with … visual animation building" den Tatbestand auf Website-Animation-Building, was ein HTML→MP4-Renderer nicht ohne Weiteres erfüllt (Packet §3.3 Lesart B als Gegenargument). Vor Launch eines Hosting-Modells mit Builder-Anteil: **Anwalt-Option** (§8) oder C.

| Fall | Durch A? | Durch B/D umgangen? | Restrisiko |
|---|---|---|---|
| (a) privat lokal | Ja (Auflagen) | Entbehrlich | **niedrig** |
| (b) kommerziell, server-seitig, Code-Kompositionen | Ja (Auflagen) | Nur mit Funktionsverzicht | **niedrig** (→ mittel bei visueller Builder-Oberfläche) |
| (c) Weitergabe/Kundeninstallation | Teilweise (nur eigene App server-seitig) | Ja (inkl. Studio-Ausschluss) | **mittel** (Anwalt-Option) |
| (d) Hosting fremder Nutzer | Nur Code-Upload-Variante; Builder: nein (→ C) | Ja für Render (plus Nutzer-Skript-Gate) | **mittel** (Anwalt-Option / C vor Builder-Launch) |

---

## 5. Auswirkungen auf HyperFrames / Remotion / Unified Production Engine

| Engine / Pfad | GSAP-frei betreibbar? | Voraussetzung / Grenze |
|---|---|---|
| **HyperFrames (npm-Pin 0.10.46)** | **Teilweise:** CSS/WAAPI-Profile (§3.1) sind architektonisch ohne GSAP-Library lauffähig (Runtime ohne GSAP-Bestand, Adapter konditional); GSAP-/MotionPath-Profile sind es nicht (H2/H5). | B/D1 nur nach G6-Smoke 0+2 mit Deps; Templates/Skills aktuell GSAP-zentriert (Default-GSAP-CDN-Tag, 13 Caption-Skins). UGC-Runtime pinnt kein Vendor-Verzeichnis (§1.2) — unter A nachzuholen, unter B physisch zu entkoppeln. |
| **Remotion (`src/remotion-render.ts`)** | **Im gelesenen Code textuell GSAP-frei, auf diesem Branch aber nicht provisioniert** (§3.2). | `my-video/` + `@remotion/cli` fehlen; eigene Lizenz **unbekannt**. Erst nach Provisionierung + Lizenz-Gate als Ausweichpfad bewertbar (D2). Keine Aussage „Remotion ersetzt GSAP lizenzsicher" zulässig. |
| **ClipForge / Agnes (`src/video/…`)** | GSAP-frei im Code, aber **kein Kompositions-Renderer**: Health-Probe bzw. Prompt-Submit, `productionEnabled/liveVerified:false`. | Von G3-O1 unberührt; kein Substitut für HF-04-Kompositionen. |
| **Unified Production Engine (HF-04-Verträge)** | Engine-Wahl je Composition-Capability; Default bis zur Freigabe: **GSAP-frei**, GSAP nur als explizit freigeschaltete Capability. | Vertragsklarheit §6 ist Voraussetzung, sonst „schwimmt" GSAP über `custom`/Assets herein. |

### 5.1 Konsequenz für HF-04-Contracts (`src/render-pipeline-contracts.ts`, nur Empfehlung — Src tabu in dieser Zelle)

- **Bis zur Owner-Freigabe (Ist-Zustand, empfohlen festzuschreiben):** GSAP-Animationen sind eine **explizit blockierte Capability**. Konkret als Blockliste zu führen (in Vertragsdoku/Manifest, nicht heimlich): `gsap`-Timeline/`capturedTimeline`, `motionPath`, `CustomEase` (GSAP-Objekt-Easings), GSAP-CDN-`<script src>`, **Inline-/lokal mitgeliefertes GSAP** in Kompositionen/Assets, Studio-Bundle-Auslieferung.
- **Der Escape-Hatch muss geschlossen werden:** `AnimationSchema.type: "custom"` (Z.48) darf kein GSAP-Eintrittstor sein; „custom" braucht eine Allowlist (CSS/WAAPI/Lottie/Three/Anime/Custom-Seek) oder wird bis zur Freigabe auf degradiert markiert.
- **Unter Option A (nach Protokoll):** Capability `gsap` als *bedingte* Capability mit Verweisen auf Owner-Protokoll-ID, gepinnte Versionen (3.14.2/3.15.0), Manifest-Hashes und Produkt-Abgrenzung (§2.1) führen — nicht als stiller Default. `RuntimeManifestSchema.binaries` (Z.118–123) bleibt der Pin-Ort; zusätzlich gehört der GSAP-Vendor-Pfad/`HYPERFRAMES_GSAP_VENDOR_DIR` als gepinnte Runtime-Angabe dazu (heute nicht vorhanden, §1.2).
- Unter B/D: Capability dauerhaft als `BLOCKED_GSAP_FREE_PROFILE` deklarieren, sodass Adapterwahl (Unified) fail-closed fehlschlägt statt herunterzufallen.

### 5.2 Konsequenz für HF-03-Skills (`SkillManifestSchema`, Z.125–139)

- `license` (Z.136) und `dependencies` (Z.137) sind Pflichtfelder im Vertrag — GSAP-Skills (GSAP-Timeline-Generierung, MotionPath-/CustomEase-Presets, die 13 `caption-skin.html`-Vorlagen mit `gsap@3.14.2`) dürfen **ohne Owner-Freigabe des GSAP-Profils nicht released** werden; bis dahin sind sie als blocker-gekennzeichnet zu führen (`OWNER_APPROVAL_REQUIRED`).
- CSS/WAAPI-Skills können unter B/D vorangehen, sobald G6-Smoke 0+2 den Pfad belegt; unter A werden GSAP-Skills erst mit Protokoll + HF02-L3-Notices freigeschaltet.
- Keine Skill-Auslieferung darf GSAP als CDN-Runtime-Fetch „nachladen" — das würde Offline-/Free-only-Profil (§1.2) und B-Garantie gleichermaßen brechen.

---

## 6. Was dieser Entscheid *nicht* löst (Geschwister-Blocker, unverändert)

G3 bleibt **BLOCKED**, bis auch diese Punkte erledigt sind (Packet §5.1; `G3-LICENSE-INVENTORY.md` §8–§9): **G3-O2** mediabunny MPL-2.0 (Volltext + Quellverweis, HF02-L4) · **G3-O3** sharp-libvips LGPL (Beilage + Austauschbarkeit, HF02-L5) · **G3-O4** Pixabay-SFX-CREDITS archivieren (HF02-L6) · **G3-O5** Root-LICENSE-Spiegel (HF02-L2) · **G3-O6** Notice-Lücken Bundles · **G3-O7** Google-Fonts-Runtime-Fetch (Offline-Profil, HF02-L7) · **G3-O8** System-Binaries außerhalb Closure. HF02-L1/L8 (Notices-Generator + CI-Gate) sind unabhängig von der GSAP-Wahl umsetzbar (Packet §5.4). Ein GSAP-A-Protokoll allein macht daraus **kein** G3-Gesamt-PASS.

---

## 7. Entscheidungsvorlage für den Owner

### 7.1 Empfehlung der Zelle (mit Begründung)

**Option A — mit den Auflagen §2.1 und den Verschärfungen §0 (Anschluss an Packet §4, dortige Empfehlung A).**

Begründung: Der Volltext gewährt breit (L18 „any website, web application, or digital interface", ausdrücklich auch für Mitbewerber in *anderen* Bereichen; L60 kommerziell ohne Charge; L56 KI-generierter Code ausdrücklich kein Prohibited Use). Das Produktfeld (HTML→MP4-Rendering für Creator-/Affiliate-Workflows, Fälle a/b) ist nicht Webflows „visual animation building" (L20/L22). Die Outputs sind Nutzer-Videos, nicht GSAP als Produkt. Das verbleibende Risiko konzentriert sich auf (i) eine künftige visuelle No-Code-Oberfläche (Fall d — dafür ist C als *vorheriger* Schritt vorzusehen) und (ii) die Vertriebs-Lesart bei Kundeninstallationen (Fall c — Anwalt-Option). Es ist unverhältnismäßig, heute das ganze Renderprofil auf B/D zu reduzieren, nur um ein Risiko abzuwehren, das an einer noch nicht gebauten Produktfläche hängt (Packet §4-Empfehlung, hier bestätigt und auf die Fälle a–d zugespitzt).

**Abweichungsvorbehalt:** Kehrt der Owner die Produktfestlegung um (visueller code-freier Animations-Builder mit GSAP-Kern ist geplant), ist diese Empfehlung **hinfällig** → dann C vor Launch, oder B/D für genau dieses Feature (Packet §4-Empfehlung, letzter Satz). Wird die Abgrenzung in §2.1 nicht unterschrieben, ist A nicht wählbar — dann B (schnellster GSAP-Ausschluss) oder D (Produktlinie) nach Risikopräferenz.

### 7.2 Entscheidungsprotokoll (LEER — von dieser Zelle nicht vorausgefüllt)

```
G3 GSAP — OWNER-ENTSCHEIDUNGSPROTOKOLL          Protokoll-ID: ____________________
Artefakt: hyperframes@0.10.46 (SHA256 7c80e1de…eb77) · GSAP 3.14.2 / 3.15.0
Vorlage: G3-GSAP-DECISION-PACKET.md + dieser Brief (PHASE1-G3) · Lizenz-Beilage:
GSAP-STANDARD-LICENSE.txt (SHA256 5f6259b3…293)

Gewählte Option (genau eine ankreuzen):
  [ ] A — Standard License akzeptieren/dokumentieren (Auflagen §7.3-A)
  [ ] B — GSAP-Pfade aus Runtime ausschließen (Capability-Blockliste §7.3-B)
  [ ] C — Schriftliche Zustimmung einholen (bis dahin BLOCK, §7.3-C)
  [ ] D — GSAP-freie Produktlinie (Capability-Blockliste §7.3-B/D)

Abgedeckte Nutzungsfälle (zutreffende ankreuzen; nicht angekreuzte bleiben blockiert):
  [ ] (a) private lokale Nutzung     [ ] (c) Softwareweitergabe/Kundeninstallation
  [ ] (b) kommerzielle Server-Renders [ ] (d) Hosting fremder Nutzer (Code-Upload)
  [ ] (d2) Hosting mit visuellem No-Code-Builder — NUR mit erteilter Zustimmung (C) zulässig

Vorbehalte / Auflagen / Abweichungen: ___________________________________________
________________________________________________________________________________
________________________________________________________________________________

Datum: ____________________   Name (Owner): ____________________
Unterschrift: ____________________

Hinweis: Ohne unterschriebenes Protokoll (Option + Datum + Name) bleibt
G3-O1 = OWNER_APPROVAL_REQUIRED. Dieses Formular wird erst durch den Owner wirksam.
```

### 7.3 Konsequenzen je Wahl

**Wenn A:** Auflagenliste (alle Pflicht, mit Hash-Beleg im Runtime-Manifest): (A1) Produkt-Abgrenzung schriftlich: kein code-freier visueller Animations-/Timeline-Builder mit GSAP-Kern (L20/L22); bei geplanter Builder-Oberfläche vorher C. (A2) GSAP nur als Engine code-/agentenerzeugter Kompositionen; kommerzielle MP4-Verwertung nach L60. (A3) Weitergabe nur als Bestandteil der eigenen UGC-App server-seitig; kein GSAP-Vertrieb/Download für Kundschaft; Fall (c) darüber hinaus nur nach Anwalt-Prüfung oder C. (A4) Notices/Header unverändert (L36); Beilage `GSAP-STANDARD-LICENSE.txt` + THIRD-PARTY-Eintrag + HF02-L3; Vendor-/Studio-Hashes gepinnt. (A5) `HYPERFRAMES_GSAP_VENDOR_DIR` in Sandbox/Manifest festnageln; Remote-Scan (§1.2) mit legitimenm Vendor-Inlining abgleichen. (A6) User-HTML-Skript-Policy (welche Fremdskripte in Nutzer-Kompositionen erlaubt sind, Packet §6.6). (A7) G6-Smoke 1 (+3 bei MotionPath) als Nachweis. (A8) Lizenzänderungen beobachten (L50); Pin bleibt auf 3.14.2/3.15.0, keine Versionsübernahme ohne Re-Evidence.

**Wenn B/D:** Capability-Blockliste (bis auf Weiteres als HF-04/HF-03-Gate zu führen): GSAP-Core/CustomEase/MotionPathPlugin (Vendor **und** Studio-Bundle), GSAP-Timelines/`capturedTimeline`, `motionPath:`-Kompositionen, GSAP-CDN-`<script src>`, Inline-/lokal eingebettetes GSAP, GSAP-Templates (Default-CDN-Tag) und `caption-skin`-Presets, Studio-Preview-GSAP. Erlaubt nur nach Nachweis: CSS/WAAPI (ggf. Lottie/Three/Anime/Custom) mit G6-Smoke 0+2; D2 (Remotion) erst nach Provisionierung + eigener Lizenzinventur (§3.2); D3 (eigene Seek-Runtime) als eigenes Vorhaben mit Paritätsnachweis.

**Wenn C:** Wartezeit bis zur schriftlichen Antwort einplanen; **bis dahin bleibt GSAP produktiv BLOCK** (keine Auslieferung, kein GSAP-Skill-Release). Anfrage erst nach ausdrücklicher Owner-Anweisung (diese Zelle hat keinen Kontakt aufgenommen). Antwortumfang wörtlich ins Protokoll übernehmen; Schweigen = keine Zustimmung; Entgeltforderung = separater Free-only-Entscheid (keine Schätzung in diesem Brief). Parallel können GSAP-freie Profile (B/D-Teilaspekte) vorbereitet werden.

---

## 8. Explizite Feststellungen und Grenzen

1. **Bis zur ausdrücklichen Owner-Freigabe (unterschriebenes Protokoll §7.2) bleibt G3-O1 `OWNER_APPROVAL_REQUIRED` und jede produktive GSAP-Nutzung blockiert** — einschließlich Studio-Bundle, Templates/Skills mit GSAP-Bezug und nutzergelieferter GSAP-Kompositionen. Dieses Briefing ist eine Entscheidungsvorbereitung, **keine Freigabe** und **keine Rechtsberatung**.
2. **Anwalt-Option:** Für Fall (c) Softwareweitergabe/Kundeninstallation mit GSAP-Bestand und Fall (d) Hosting (insbesondere mit visuellem Builder-Anteil) wird eine anwaltliche Prüfung der Einordnung empfohlen, **bevor** diese Fälle produktiv scharf geschaltet werden. Weder Packet noch dieser Brief ersetzen sie.
3. **Kein Kontakt erfolgt:** Diese Zelle hat Webflow/GreenSock nicht kontaktiert (keine E-Mail, keine Formulare). Option C ist ein Owner-Schritt nach gesonderter Anweisung.
4. **Textstand:** Beigelegt ist die Fassung zum Fetch 2026-12-15 (Packet §1). Spätere Änderungen (L50) erfassen künftige Versionen; gepinnte 3.14.2/3.15.0 hätten nach L50 die hier beigelegten Bedingungen. Eine Archivfassung zum jeweiligen Build-Zeitpunkt der Vendor-Dateien liegt nicht vor; die Anwendung des aktuellen Textes auf beide Versionen ist [EINORDNUNG] (Packet §6.2).
5. **GreenSock vs. Webflow** (Header vs. Volltext) ist unaufgelöst (Packet §3/§6.3); bei Option C den Volltext-Ansprechpartner (Webflow) adressieren.
6. **Beweisgrenzen:** H1–H5 unbewiesen (§3.1); G6-Baseline ist CSS-Fixture *mit* Vendor, nicht GSAP-frei *ohne* Vendor, und nicht strikt offline; Runtime-Pfad-Probe BLOCKED. Bundle-Aussagen beruhen auf Banner-Zählung/String-Suche über ganz `dist/` (Packet §6.8), nicht auf vollständiger Decompilation.
7. **Env-/Pfadrisiko:** `HYPERFRAMES_GSAP_VENDOR_DIR` erlaubt konzeptionell jeden Pfad — unter A zu pinnen, unter B zu entwerten (Packet §6.5). Der UGC-Runtime-Stand §1.2 ist eine Lesezeitpunkt-Beobachtung bei aktivem parallelem Writer und vor einer Implementierungszelle erneut zu verifizieren.
8. **Remotion-Lizenz unbekannt** (§3.2) — keine Aussage zu „source-available"/kommerziellen Bedingungen wird für diesen Branch getroffen, weil das Repo dafür keinen Beleg enthält.

---

## 9. Verdikt-Vorschlag für die G8-Matrix (kein PASS durch diese Zelle)

| Teil | Vorschlag | Begründung |
|---|---|---|
| Closure 127/127 | unverändert PASS-fähig (113 permissive, 14 weak optional, 0 copyleft/unknown) | G3-Inventur, Packet §5.1 |
| **G3-O1 (GSAP)** | **BLOCKED / OWNER_APPROVAL_REQUIRED** bis unterschriebenes Owner-Protokoll (§7.2) | Entscheidungspaket + dieser Brief liegen vor; Protokoll fehlt. Fail-closed. |
| G3-O2–O8 | unverändert (Packet §5.1, §6 dieses Briefs) | Von GSAP-Wahl unberührt |
| G3 gesamt | **BLOCKED** | Setzt O1-Entscheid + O2–O8-Erledigung voraus |

Matrix-Zeile (Vorschlag): „`G3 = BLOCKED` (Stand 2026-12-16), Unterzeile: Closure 127/127 PASS-fähig; G3-O1 GSAP = OWNER_APPROVAL_REQUIRED, Packet `G3-GSAP-DECISION-PACKET.md` + Brief `G3-OWNER-DECISION-BRIEF.md` (PHASE1-G3), Lizenz-Beilage SHA256 `5f6259b3…293`, Optionen A–D, Empfehlung A mit Auflagen (unverbindlich)". Kein VERIFIED_PASS für G3-O1 ohne Protokoll-ID/Datum und passende Option (Packet §5.2).

---

## 10. Evidence — Kommandos, Exit-Codes, Pfade (diese Zelle)

Alle Kommandos nicht-destruktiv (Lesen/Hash/Grep/JSON-Parse), keine Installation, kein Render, kein Netz-Kontakt zu Webflow. Arbeitsverzeichnis `/tmp/opencode/hf-prod-engine`, soweit nicht anders angegeben.

| # | Kommando (Kern) | Exit | Ergebnis |
|---|---|---|---|
| 1 | `git -C /tmp/opencode/hf-prod-engine rev-parse HEAD` + `status --porcelain` (Start) | 0 | HEAD `b3954136…`; dirty nur paralleler Writer (4 Dateien, § Kopf) |
| 2 | `sha256sum /tmp/opencode/hf01-g1-tmp/hyperframes-0.10.46.tgz` + Beilage | 0 | `7c80e1de…eb77` (=G1); Beilage `5f6259b3…293` (=Packet §1) |
| 3 | `python3` Parse `g3-license-inventory.json` (Closure/Opens/Verdict) | 0 | 127 total (69 reg/58 opt), 127 resolved, 0 unresolved; G3-O1 BLOCK, O2–O8 wie §6 |
| 4 | `sha256sum` der 6 Quell-Dokumente | 0 | Packet `321b26a483fa0f9beefa3c7c1ddb02f180b72773310c911541b0dca5d2c867a7`, Lizenz `5f6259b38053c894d2370b8683f4d817a627d036a83cad3758cfad7d9dc0e293`, Inventar-MD `57659dc9b098707d961cd58f0df0b62b485de2ded08f5a9668d25ea52e32f8e0`, Inventar-JSON `8b401ff8e613e28a0e47286e1d54c728f079eb60ed628814e6cc4f2ff8f91b2c`, G1 `12b305482fdb6db509cb4616bc5016fd0a97157a44fab3684c527d8f8b745def`, G6 `526fe38c1adcaea67bfcf28d2618e85ec233cca65e923b9dbc9f293b656e1f64` |
| 5 | Repo-Grep `gsap` in `src/hyperframes-*.ts`, `render-pipeline-contracts.ts`, `src/video/clipforge*.ts`, `agnes.ts` | 0 (keine/gsap-Treffer in Runtime-Vertrag; Treffer nur Remote-Scan) | Kein GSAP-Vendor-Pin im UGC-Runtime (§1.2) |
| 6 | `grep -n HYPERFRAMES_GSAP_VENDOR_DIR\|scanHtmlForRemoteRefs\|REMOTE_REF src/hyperframes-*.ts` | 0 | Nur Remote-Scan-Treffer; kein Vendor-Env (§1.2) |
| 7 | `python3` Root-`package.json` + `package-lock.json`: Remotion/GSAP-Einträge; `ls my-video` | 0 / 2 (Verzeichnis fehlt) | 0 Remotion-/GSAP-Deps; `my-video/` nicht vorhanden (§3.2) |
| 8 | `git ls-files \| grep -i remotion\|my-video` | 0 | Nur `src/remotion-*.ts`, Migration, Tests — kein `my-video`-Projekt |
| 9 | Dist-Grep Extrakt: Adapter-Namen `name:"…"` in `hyperframe.runtime.iife.js`/`chunk-HCARRPAP.js` | 0 | je 1× `gsap/css/animejs/lottie/three/waapi` u. a. (§3.1) |
| 10 | `grep -n gsap\|fixture scripts/hf-benchmark.mjs` | 0 | Fixture reine CSS-Animation (Z.231–237) (§3.1) |
| 11 | `grep GSAP\|vendor src/hyperframes-contract.ts` + `sed`-Lektüre | 1 (kein Treffer) / 0 | Kein GSAP-/Vendor-Bezug im Command-Vertrag |
| 12 | `date -u` | 0 | 2026-12-16 (Laufzeit) |

**Evidence-Pfade:** dieser Brief `docs/security/hyperframes/G3-OWNER-DECISION-BRIEF.md` (einzige Schreibdatei) · Quellen: `G3-GSAP-DECISION-PACKET.md`, `GSAP-STANDARD-LICENSE.txt`, `G3-LICENSE-INVENTORY.md`, `g3-license-inventory.json`, `G1-ARTIFACT-SELECTION.md`, `G6-BENCHMARK.md` (alle `docs/security/hyperframes/`, read-only) · Extrakt: `/tmp/opencode/hf01-g1-tmp/extract/package/dist/` (read-only Grep) · Tarball: `/tmp/opencode/hf01-g1-tmp/hyperframes-0.10.46.tgz`.

**HEAD Ende:** `b3954136e95a362841eaf3d4da9c629b50f21281` (identisch zu HEAD Start; Verifikation per `git rev-parse HEAD` nach Schreiberstellung, Exit 0) · **Status: ABGESCHLOSSEN als Owner-Briefing — Entscheidung ausstehend. Kein PASS behauptet.**

### Blocker / nächste Aktion

- **Blocker (unverändert):** G3-O1 ohne Owner-Protokoll (§7.2); G3-O2–O8 (§6); G6-Smoke 0–2 für Vendor-Entfernung (§3.1); Remotion-Provisionierung + Lizenz-Gate falls D2 (§3.2); UGC-seitige Vendor-Pinung/Remote-Scan-Abgleich falls A (§1.2, Implementierungszelle).
- **Nächste Aktion (Owner):** Protokoll §7.2 ausfüllen (Option, Fälle a–d, Datum, Name/Unterschrift). Danach: bei A → HF02-L3 + A1–A8 in Implementierungs-/Verifikationszelle; bei B/D → Capability-Blockliste (§7.3) + G6-Smoke 0+2; bei C → Anfrage durch Owner (diese Zelle kontaktiert niemanden), GSAP bis Antwort BLOCK.
