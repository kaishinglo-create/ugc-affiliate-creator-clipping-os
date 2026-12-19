# Zelle R2 (Audit) — Remotion Video Production Engine Roadmap (MECE-Lauf)
- **Zelle:** R2 (Audit, read-only)
- **Auftrag:** Analyse bestehender Integrationspunkte für lokale Remotion-Render-Engine und Ist-Stand isoliertes PoC `my-video/` (P1–P4 Planung), **keine** Code-/Roadmap-Edits, **kein** Render/Install/Download.
- **Repo-Root (absolut):** `/home/kaishinglo/ugc-affiliate-creator-clipping-os`
- **Session-cwd (Hinweis):** `my-video/` (nicht angenommen als Arbeitsroot; absolute Pfade verwendet)
- **Datum (Audit-Kontext):** 2026-12-10 (lokal)
- **Datei-Eigentum (eingehalten):** ausschließlich diese Datei geschrieben.

## Gelesene Dateien (Auszug, relevant)
**PoC `my-video/`**
- `my-video/package.json`
- `my-video/package-lock.json` (existiert; nicht im Detail parse-nötig außer Kontext)
- `my-video/remotion.config.ts`
- `my-video/README.md`
- `my-video/src/index.ts`
- `my-video/src/Root.tsx`
- `my-video/src/Composition.tsx`
- `my-video/src/NewComposition.tsx`
- `my-video/tsconfig.json` (existiert, nicht im Volltext zitiert)
- `my-video/node_modules/remotion/package.json` (license-Feld)
- `my-video/node_modules/@remotion/cli/package.json` (license-Feld + deps)

**Haupt-Repo (Media/Jobs/Orchestrierung/Schema)**
- `src/media-composition.ts`
- `src/media-release.ts`
- `src/phase-g-pipeline.ts`
- `src/jobs.ts`
- `src/orchestration.ts` (Auszüge)
- `src/workflows.ts` (Auszüge)
- `src/engine.ts` (Auszüge: `PHASE_G_PIPELINE`-Handling, Tick/Claim-Filter)
- `src/index.ts` (Auszüge: `/api/phase-g/pipeline`, `/api/phase-g/pipeline/:id`, Media-Release/Export-Routen)
- `src/video/clipping.ts`
- `src/content-production.ts`
- `src/media-workspace.ts`
- `src/media-ingest.ts`
- `prisma/schema.prisma` (Job/JobType, MediaSource, QualityReport, AssetVersion, Approval-Nutzung kontextuell via Code)

**Hinweis zu WIP:** `git status --short -- my-video` zeigt `?? my-video/` (untracked WIP). Nicht verändert.

## Kommandos + Exit Codes (reproduzierbare Prüfungen)
Alle Kommandos im Audit ausgeführt (Ausgaben zusammengefasst):

1. `ls -la /home/kaishinglo/ugc-affiliate-creator-clipping-os/my-video`  
   - Exit: 0; zeigt u. a. `package.json`, `remotion.config.ts`, `src/`, `node_modules/`, `README.md`, `eslint.config.mjs`, `tsconfig.json`, `public/` (leer), keine `out/`, keine `*.mp4` sichtbar.
2. `cat my-video/package.json`  
   - Exit: 0; siehe „my-video Ist-Stand“ unten.
3. `cat my-video/remotion.config.ts`  
   - Exit: 0; Rspack + Overwrite + Premount/Layer/Still/Video image format settings (siehe unten).
4. `cat my-video/src/index.ts`, `src/Root.tsx`, `src/Composition.tsx`, `src/NewComposition.tsx`  
   - Exit: 0; Inhalte unten zusammengefasst.
5. `find my-video -maxdepth 2 -type f -name "*.mp4"` → keine Ausgabe; Exit 0.  
   `find my-video -maxdepth 2 -type d (out|output|dist|build)` → keine Ausgabe; Exit 0.  
   `find my-video -name '*.mp4' -o -name '*.webm' -o -name '*.mov'` → keine Ausgabe; Exit 0.
6. `git -C /home/kaishinglo/ugc-affiliate-creator-clipping-os status --short -- my-video`  
   - Exit: 0; Ausgabe: `?? my-video/`.
7. Hardware/lokal (nur Fakten, keine Benchmarks):  
   - `node --version` → Exit 0: `v22.23.5`  
   - `nproc` → Exit 0: `2`  
   - `free -h` → Exit 0 (gekürzt): Mem total ~6.4Gi, used ~5.3Gi, free ~48Mi, avail ~1.2Gi, Swap 0B.
8. Lizenz-Dateien in `my-video/node_modules`:  
   - `ls my-video/node_modules/remotion/LICENSE*` → Exit 0: `.../remotion/LICENSE.md` vorhanden.  
   - `ls my-video/node_modules/@remotion/cli/LICENSE*` → Exit 0: `.../@remotion/cli/LICENSE.md` vorhanden.  
   - `grep '"license"'` in `remotion/package.json` → `SEE LICENSE IN LICENSE.md` (Exit 0). In `@remotion/cli/package.json` → `SEE LICENSE IN LICENSE.md` (Exit 0).
9. Repo-Suche (Kontext): `grep -rn "Remotion\|remotion" src` → keine Treffer (Exit 0, keine Matches). `grep -rn "my-video" src|package.json|README.md` → keine Treffer im Haupt-Repo-Code/Config (außer ggf. nicht vorhanden; Bestätigung: keine Referenzen). `PHASE_G_PIPELINE` nur in Engine/Jobs/Phase-G/Index/Generated-Prisma-Artefakten (siehe Details unten).

## my-video Ist-Stand (isoliertes PoC)
- **Pfad:** `/home/kaishinglo/ugc-affiliate-creator-clipping-os/my-video` (untracked WIP, `?? my-video/`).
- **package.json (relevant):**
  - `name`: `my-video`, `private`: true, `license`: `UNLICENSED`, `engines.node`: `^20.19.0 || ^22.13.0 || >=24` (lokal Node `v22.23.5` passt).
  - Dependencies (Auszug): `remotion@4.0.549`, `@remotion/cli@4.0.549`, `@remotion/cloudrun@4.0.549`, `@remotion/enable-scss@4.0.549`, `@remotion/animated-emoji@4.0.549`, `@remotion/animation-utils@4.0.549`, `@remotion/video-matting@4.0.549`, `@huggingface/transformers@4.2.0`, `react@19.3.1`, `react-dom@19.3.1`.
  - Dev: `@remotion/eslint-config-flat@4.0.549`, TS 5.9.3, eslint 10.15.0, prettier 3.8.1.
  - Scripts: `dev`=`remotion studio`, `build`=`remotion bundle`, `upgrade`=`remotion upgrade`, `lint`=`eslint src && tsc`.
- **remotion.config.ts:** `setRspack(true)`, `setOverwriteOutput(true)`, `setDefaultPremountInSeconds(2)`, `setShowPremounting(true)`, `setShowLayerFrameNumbers(true)`, `setStillImageFormat('webp')`, `setVideoImageFormat('png')`. **Keine** explizite Vorgabe für MP4-Container/Codec in dieser Config (Standardverhalten von Remotion/CLI kann abweichen; für P2 „MP4“ muss im Render-Command/Config explizit festgelegt werden).
- **src/index.ts:** `registerRoot(RemotionRoot)`.
- **src/Root.tsx:** registriert `<MyComposition />` und zusätzlich `<Composition id="NewComposition" component={NewComposition} durationInFrames={600} fps={30} width={1280} height={720} />`.
- **src/Composition.tsx:** exportiert `MyComposition` (Komposition `id="MorningPress"`), `durationInFrames={600}`, `fps={30}`, `width={1280}`, `height={720}`, `calculateMetadata` leer. Inhalt: deutschsprachiges Text-Video („DigitalOS…“), Stil u. a. `backgroundColor "#0F172A"`, `fontFamily system-ui/...` (kein explizit geladenes **Inter** laut Code). Farben im Code u. a. `#34D399,#9CA3AF,#60A5FA,#F59E0B,#A78BFA,#F9FAFB,#E5E7EB` — **nicht identisch** zu P2-Tokenliste (`#060813/#15182A/#9164FA/#A855F7/#C084FC/#34D399/#FFFFFF`).
- **src/NewComposition.tsx:** minimal (`return null`).
- **Outputs/Artefakte:** keine `*.mp4|*.webm|*.mov` gefunden; keine `out/`, `output/`, `dist/`, `build/` unter `my-video` (maxdepth 2 geprüft). **Kein gerendertes MP4 vorhanden.**
- **Bewertung:** Isoliertes PoC/Experimentierprojekt (nicht in Haupt-Repo verdrahtet). Aktueller Stand ist **nicht** P2 (falsche Auflösung/Dauer/Design-Tokens/Schrift/fehlender Output). `node_modules` vorhanden (lokal), aber Projekt ist untracked WIP — Schutzvermerk erforderlich (keine automatischen Aufräum-/Commit-Aktionen).

## Soll-Ist-Tabelle P2 (30s Trailer 1920×1080/30fps/900 Frames MP4)
| Aspekt | P2-Spec (aus Aufgabe) | Ist (my-video) | Lücke / Hinweis |
|---|---|---|---|
| Dauer | 30s = **900 Frames** @30fps | `MorningPress`: 600 Frames @30fps (20s); `NewComposition` 600 Frames | Kompositionen/Timings anpassen oder neue P2-Composition |
| Auflösung | **1920×1080** | 1280×720 | Root/Composition-Props ändern; Layout prüfen |
| FPS | 30 | 30 | OK (Wert vorhanden) |
| Ausgabeformat | **gerendertes MP4** (+ Evidence) | Kein MP4/WebM/Mov gefunden; `remotion.config.ts` setzt `setVideoImageFormat('png')` (Bildfolge-Kontext) und keine explizite MP4-Codec/Container-Policy im Repo sichtbar | Render-Pipeline/CLI-Aufruf und Config (Codec/Container) definieren; Output-Pfad/Evidence festlegen |
| Design-Tokens | `#060813/#15182A/#9164FA/#A855F7/#C084FC/#34D399/#FFFFFF` | andere Palette (z. B. `#0F172A`, `#E5E7EB`, `#34D399`, `#60A5FA`, `#F59E0B`, `#A78BFA`, `#F9FAFB`) | Token-System/Theme in Remotion-Komponenten umsetzen |
| Typografie | **Inter** | `fontFamily: system-ui, -apple-system, 'Segoe UI', ...` | Inter einbinden (Font-Asset/`@remotion/google-fonts` oder lokale Fonts) + Lizensierung/Assets klären |
| Dashboard-Assets | aus **freigegebenen Quellen** | keine Dashboard-/Screenshot-/Asset-Imports im untersuchten Code sichtbar | Asset-Pipeline (Quellen, Freigabe, Pfade, ggf. `public/`) definieren |
| Kennzeichnung | visionäre Darstellungen kennzeichnen | nicht umgesetzt | explizite Overlay/Label-Logik in P2-Scene |
| Evidence | gerendertes MP4 + Evidence | nicht vorhanden | Evidence-Ablage (Pfad, Hash, Metadaten) und Gate-Kriterien in Roadmap/Docs verankern |

## Integrationspunkt-Karte (Haupt-Repo, Datei:Symbol/Funktion)
**Durable Queue / Jobs (bestehende Pipeline)**
- `src/jobs.ts`: `JobTypeValue` enthält `'PHASE_G_PIPELINE'`; `createJob`, `claimDueJobs`, `heartbeatJob`, `failJob`, `completeJob`, `recoverExpiredJobs`, `cancelJob`, Backoff/Leases/Timeouts. Engine triggert Ausführung für bestimmte Typen.
- `src/engine.ts`: `executeClaimedJob` ruft bei `job.type === 'PHASE_G_PIPELINE'` `executePhaseGPipelineJob(workspaceId, job, workerId, leaseTtlMs)` aus `./phase-g-pipeline.js` auf; `claimDueJobs` filtert Typen inkl. `PHASE_G_PIPELINE` (abhängig von Discovery-Flag). Tick/Recovery/STOP-Prüfungen vorhanden.

**Orchestrierung / Workflows (andere Ebene, nicht derselbe Render-Pfad)**
- `src/orchestration.ts`: Unternehmens-/Agent-Orchestrierung (OrchestrationRun/Task, Job-Verknüpfung für AGENT_TASK), **kein** direkter Remotion-Render; relevant als möglicher „Trigger“-Kontext, aber konkurrierende Rendering-Infrastruktur droht nur, wenn man zusätzlich einen zweiten Render-Job-Typ ohne klare Abgrenzung einführt.
- `src/workflows.ts`: generische Workflow-Runs (`ACTION_REGISTRY` u. a.), ebenfalls kein Remotion.

**Phase-G Media Pipeline (bestehender „Media Job“-Pfad, FFmpeg-basiert)**
- `src/phase-g-pipeline.ts`: `enqueuePhaseGPipeline` (validiert Payload via Zod, prüft Rights via `assertMediaRights`, erstellt Job `type: 'PHASE_G_PIPELINE'`, category `MEDIA`, idempotency optional). `runPhaseGPipeline`: prüft STOP, `probeMedia`, `autoRankClips`, wählt bestes Segment, exportiert via `exportVideo` (FFmpeg) nach `workspaceMediaPath`, erzeugt Thumbnail via `generateThumbnail`, registriert Derived Media (`registerDerivedMedia`), fordert Release/Quality via `requestClipRelease` (`rightsStatus` aus Source erzwungen). `executePhaseGPipelineJob`: Lease-Fencing, STOP/KillSwitch, Heartbeat, Ergebnisredaktion, Audit-Events. **Dies ist der nächste logische Integrationsanker für P4** (Job-Typ/Engine/Lease/STOP/Audit bereits vorhanden), aber aktuell **FFmpeg-Export/Clip-Export**, nicht Remotion-Render.
- `src/media-composition.ts`: `generateThumbnail` (FFmpeg), `createVtt`, `autoRankClips` (nutzt `video/clipping`).
- `src/media-release.ts`: `requestClipRelease` (QualityGate + Approval `entityType media_clip`), `assertClipReleased`, `listClipReleases`.
- `src/media-ingest.ts`: `registerUpload/registerUrlSource`, Rights-Checks (`assertMediaRights`, `registerDerivedMedia`), SSRF/Größen-/MIME-Regeln.
- `src/media-workspace.ts`: Workspace-Root/Pfad-Containment, Fehler-Mapping, `publicMediaJob`.
- `src/content-production.ts`: Profile (9:16/16:9/1:1), VTT-Helper, Thumbnail-Args, regelbasierte Copy-Hinweise.
- `src/video/clipping.ts`: FFmpeg/ffprobe-Primitiven (`probeMedia`, `runBinary`, `exportVideo`/Clip-Funktionen laut Dateiausschnitt), Pfad-Safety, Timeouts/Abort. **Keine Remotion-Nutzung.**

**API-Routen (relevant für P4-Schnittstellen)**
- `src/index.ts`: u. a. `POST /api/phase-g/pipeline` (Operator+STOP-Check, enqueued Job, antwortet mit `publicMediaJob`), `GET /api/phase-g/pipeline/:id` (nur `PHASE_G_PIPELINE`, Workspace-scoped), Media-Release-Export-Route (`POST /api/media/releases/:id/export`) ruft `exportVideo` (FFmpeg) auf (mit STOP/Role/Approval-Assertions). **Keine Remotion-Render-HTTP-Route vorhanden.**

**Datenmodell (Prisma, relevant)**
- `prisma/schema.prisma`: `enum JobType { WORKFLOW_RUN AGENT_TASK CONTENT_DISCOVERY PHASE_G_PIPELINE }` (Quelle); `model Job` mit Lease/Felder; `model MediaSource`, `model QualityReport`, `model Approval` (genutzt in media-release via `tx.approval...`, entityType `media_clip`). **Kein dediziertes `RenderJob`/`Composition`/`RemotionJob`-Model.** Hinweis: `src/generated/prisma/*` enthält in Auszügen auch `CLIPFORGE_RENDER` (Generated-Artefakt) — im Source-Schema nicht gesehen; potenzielle Drift/Alt-Generat — **nicht ändern**, nur benennen.

**Clipping-Pipeline (FFmpeg/Whisper-Kontext, vorhanden im Repo)**
- `src/video/clipping.ts` (FFmpeg/ffprobe, Szenenerkennung etc., wie oben). Weitere Clipping-nahe Module im Tree vorhanden (z. B. `src/clip-ranking.ts`, `src/clipping/*` laut Dateiliste in Arbeitskontext früher sichtbar) — Integrationslogik für „Clips“ ist dort, aber **Render-Engine für programmatische Motion-Graphics/Compositions aus my-video ist aktuell nur in my-video (Remotion) isoliert, nicht im Hauptsystem angebunden.**

## Remotion-Lizenz/Free-only (offline, prüfbar)
- **my-video/package.json:** `"license": "UNLICENSED"`, `private: true`.
- **Installierte Pakete (lokal, node_modules):**
  - `remotion@4.0.549` (`my-video/node_modules/remotion/package.json`): `"license": "SEE LICENSE IN LICENSE.md"`; `LICENSE.md` vorhanden unter `my-video/node_modules/remotion/LICENSE.md`.
  - `@remotion/cli@4.0.549`: `"license": "SEE LICENSE IN LICENSE.md"`; `LICENSE.md` vorhanden unter `my-video/node_modules/@remotion/cli/LICENSE.md`.
- **my-video/README.md (Auszug):** „Note that for some entities a company license is needed. [Read the terms here](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md).“
- **Offene, nicht aus lokalen Dateien ableitbare Punkte (müssen als P1-Task/Blocker behandelt werden, keine Behauptung „kompatibel“):**
  - Genaue Lizenz-/Preismodell-Regeln (Company License-Schwelle, Nutzungskontext, ob „Free-only“-Betrieb im Sinne des Projekts erlaubt ist) hängen von Remotion-Terms ab (remote). **Nicht** via Web-Recherche verifiziert in diesem Audit; daher: **Lizenz-Compliance/Commercial-Use-Prüfung ist ein expliziter P1-Blocker/Task** (Owner/Legal/Policy klären) bevor produktive/skalierte Nutzung oder Distribution geplant wird. OD-005 (keine unapproved Downloads/Installs) bleibt zu beachten bei zukünftigen Setup-Schritten.

## Empfohlen: (a) PoC-Soll-Ist-Lücke als konkrete P1/P2-Tasks mit Acceptance Criteria
**P1 (Discovery, vor P2-Implementierung) — vorgeschlagene Tasks**
1. **T-P1-LIC:** Lizenz-/Nutzungsprüfung Remotion (lokal gefundene `LICENSE.md` lesen + Owner-Entscheidung dokumentieren). **AC:** schriftliche Entscheidung (erlaubt/nicht erlaubt/auf Bedingungen) im Repo (z. B. `docs/...`) verlinkt; bei „nicht erlaubt“ Stop für Remotion-Track.
2. **T-P1-ARCH:** Ziel-Architektur für Remotion-Render festlegen: **separater Renderer-Prozess/Service** vs. In-Process-Call aus Node-Worker, mit klarer Abgrenzung zu bestehendem FFmpeg/`video/clipping.ts` (keine Dopplung der Verantwortlichkeiten). **AC:** ADR/kurzes Design-Dokument mit Datenfluss, Prozessgrenzen, Timeout-/Ressourcenstrategie.
3. **T-P1-RENDER-RUNTIME:** Chromium/Headless-Browser-Abhängigkeiten und Download-Verhalten von Remotion (Render) evaluieren (lokal, offline nur Dokumentation des Risikos). **AC:** Liste erwarteter Binaries/Downloads, Blocker-Hinweis zu OD-005 (keine unapproved Downloads) und erforderliche Genehmigungsschritte.
4. **T-P1-OUTPUT-CONTRACT:** Definiere P2-Output-Contract (Dateiname, Pfad unter Workspace-Media-Regeln, MP4-Codec/Container, Auflösung/FPS/Frames, Prüfsummen/Evidence-Format). **AC:** vertragliche Spec in `docs/` + Beispiel-Evidence-Struktur.
5. **T-P1-MYVIDEO-STRATEGY:** Entscheide, ob `my-video/` als **Template-Repo-Teil** bleibt (aktuell untracked WIP) oder in definierte Struktur überführt wird (inkl. Git-Tracking-Policy). **AC:** Entscheidung protokolliert; wenn „überführen“, Migrationsplan ohne Datenverlust.

**P2 (PoC 30s Trailer 1920×1080/30fps/900 Frames MP4) — vorgeschlagene Tasks**
1. **T-P2-COMP:** Neue/angepasste Remotion-Composition `P2Trailer` (oder klar benannte ID) mit `width=1920,height=1080,fps=30,durationInFrames=900`. **AC:** Composition in `my-video/src` renderbar (lokal, manuell) und Metadaten stimmen.
2. **T-P2-STYLE:** Design-Tokens + Inter einbauen (Assets/Font-Loading dokumentiert). Visionäre Darstellungen **sichtbar gekennzeichnet** (z. B. Badge/Label „Konzept/Vision“). **AC:** visuelle Abnahme-Checkliste erfüllt; keine stillen erfundenen „Real“-Behauptungen im Video-Text.
3. **T-P2-ASSETS:** Dashboard-Assets aus **freigegebenen Quellen** einbinden (mit Quellenangabe/Evidence im Repo-Doku). **AC:** Asset-Liste + Freigabe-Nachweisreferenz; keine ungeprüften Drittinhalte.
4. **T-P2-RENDER:** Render-Command/Script für MP4 definieren (z. B. `remotion render ... out/p2-trailer.mp4`) inkl. Codec/Container explizit. **AC:** lokal erzeugte MP4-Datei vorhanden, Dauer/Resolution/FPS via ffprobe verifiziert (Evidence-Datei).
5. **T-P2-EVIDENCE:** Evidence-Artefakte ablegen (z. B. `docs/.../p2/` oder definierter Pfad): Render-Log (redacted), ffprobe-Output, SHA256, Kurz-Notiz zu Umgebung (Node, Remotion-Version). **AC:** Gate prüfbar ohne manuelles Nachfragen.

## Empfohlen: (b) Template-System-Abgrenzung P3 (welche Templates zuerst, welche Abhängigkeit zu Clipping/Faceless)
- **Erste Templates (Vorschlag, priorisiert):**
  1. `promo-16x9` (1920×1080) — Grundlage für längere Erklär-/Promo-Snippets; passt zu bestehenden Phase-G-Profil-Konzepten (`16:9` in `content-production.ts`).
  2. `short-9x16` (1080×1920) — Short-Form; eng verwandt mit `media-composition`/Phase-G Profil `9:16` und ggf. Ableitung aus Clipping-Ergebnissen.
  3. `square-1x1` (1080×1080) — optional dritter Schritt; niedrigerer Nutzen als 16:9/9:16 initial.
- **Abgrenzung P3 vs. bestehende Systeme:**
  - **Clipping/Faceless (bestehend, FFmpeg-basiert):** `phase-g-pipeline.ts` + `video/clipping.ts` erzeugen/kuratieren Clips aus vorhandenem Footage (Detect/Rank/Export/Thumbnail). Remotion-Templates sind **programmatische Motion-Graphics/Overlays/Compositions** (neue Render-Quelle), nicht Ersatz für rohe Video-Cuts, außer explizit geplant.
  - **Abhängigkeiten:** Templates brauchen (a) P1/P2 geklärt (Lizenz, Runtime), (b) definiertes Input-Contract (Props/JSON-Schema pro Template), (c) Entscheidung, ob Outputs als `MediaSource`/Derived in bestehendes Rechte-/Release-Modell fließen sollen (`media-ingest.ts`, `media-release.ts`). Ohne diese Kopplung entsteht wieder ein Inselsystem.
  - **Faceless:** Wenn „faceless“ bedeutet „ohne sichtbare Person, generierte/animierte Szenen“, sind Remotion-Templates ein möglicher Baustein; **nicht** automatisch identisch mit FFmpeg-Clipping-Pipeline. Klare Produktdefinition in Roadmap nötig, um Dopplung (z. B. zwei „Render“-Job-Typen) zu vermeiden.
- **Konkrete erste Abhängigkeiten (technisch):** Template-Registry/Manifest (welches Template, erlaubte Props, Dauer/FPS/Res), Output-Pfade unter `workspaceMediaRoot`-Logik oder explizit getrennte Roots mit gleicher Sicherheitslogik (`assertWorkspaceMediaPath`-Prinzipien), und Anbindung an `QualityReport`/Approval nur wenn als veröffentlichbare Assets behandelt.

## Empfohlen: (c) welche bestehenden Dateien die Roadmap als „affectedFiles“ nennen sollte
**Wahrscheinlich betroffen (P4/Integration, bei geplanter Anbindung an Queue/Worker/Media):**
- `src/jobs.ts` (ggf. neuer `JobType` wie `REMOTION_RENDER` oder Nutzung/Erweiterung von `PHASE_G_PIPELINE`-Semantik — **Entscheidung erforderlich**, keine stillschweigende Dopplung)
- `src/engine.ts` (neuer Branch/Driver für Remotion-Jobs, STOP/KillSwitch/Lease-Handling übernehmen oder klar abgrenzen)
- `src/phase-g-pipeline.ts` **oder** neues Modul `src/remotion-pipeline.ts` (je nach Architekturentscheidung P1-T-P1-ARCH)
- `src/media-workspace.ts`, `src/media-ingest.ts`, `src/media-release.ts` (wenn Remotion-Outputs als MediaSources/Derived registriert und über Release/Quality laufen sollen)
- `src/content-production.ts` (Profile/Output-Spezifika konsolidieren; aktuell FFmpeg-Thumbnail-Args fokussiert)
- `src/video/clipping.ts` (nur falls gemeinsame Helfer extrahiert werden; **nicht** für Remotion-Render missbrauchen)
- `src/index.ts` (neue API-Routen z. B. `POST /api/remotion/render`/enqueue, Status-Endpunkte) + Rate-Limits/STOP/Role-Checks analog zu Phase-G
- `prisma/schema.prisma` (+ Migrationen, falls neuer JobType/Metadatenmodell nötig) — **nur nach Entscheidung;** Generated `src/generated/prisma/*` nicht manuell editieren
- `docs/` (Roadmap-Ergänzung, Evidence/Runbooks, Lizenz-Entscheidungsdokument)
- `my-video/` (als Quell-PoC/Templates-Basis): `package.json`, `remotion.config.ts`, `src/Root.tsx`, neue `src/compositions/*`, Assets unter `public/` oder definiertem Ordner (je nach P1-Entscheidung)

**Eher nicht betroffen (nur lesen/Referenz):** `src/orchestration.ts`, `src/workflows.ts`, außer wenn Remotion explizit als orkestrierter Schritt modelliert wird (separat entscheiden).

## Empfohlen: (d) Risiken
- **Chromium/Headless-Browser-Download bei Remotion-Render (OD-005 beachten):** Remotion-Rendering kann Browser-Binaries herunterladen/benötigen. **Keine unapproved Downloads/Installs** durchführen. In P1 explizit als Blocker/Risk dokumentieren und Genehmigung einholen, bevor lokale Render-Umgebung vorbereitet wird.
- **Render-Dauer/Ressourcen:** 900 Frames @1080p auf 2 vCPU / knappem RAM (lokale Fakten: 2 CPU, niedriger verfügbarer Speicher im Moment der Prüfung) → lange Renderzeiten, OOM-Gefahr; Timeouts, Queue-Backpressure, Worker-Isolation und ggf. `threads`/Ressourcenlimits müssen Teil der Architektur sein. Keine Benchmark-Behauptungen ohne Messung.
- **npm-Abhängigkeiten in `my-video/` sind untracked WIP (`?? my-video/`):** Schutzvermerk — **nicht** versehentlich committen/überschreiben; Änderungen nur mit expliziter Zustimmung. `node_modules` ist groß und sollte nicht in Git versioniert werden (Policy prüfen).
- **Konkurrierende Rendering-Infrastruktur / Dopplung:** Bestehendes System nutzt **FFmpeg** (`video/clipping.ts`, Phase-G). Remotion ist eine andere Render-Engine (Browser-basiert). Gefahr: zweiter paralleler „Render-Job“-Weg mit anderer Semantik, anderer Fehlerbehandlung, anderen Pfad-/Rechte-Regeln. P1 muss klare Verantwortlichkeiten und ggf. gemeinsame Wrapper (Pfad-Containment, STOP, Audit) definieren.
- **Lizenz-/Commercial-Risiko:** `license: SEE LICENSE IN LICENSE.md` + README-Hinweis auf Company License für manche Entities. Ohne geprüfte Entscheidung kein produktiver Rollout (Free-only/Policy-Konflikt möglich).
- **STOP/Kill-Switch & Side-Effects:** Jede neue Render-Queue/Worker-Integration muss STOP vor side effects respektieren (wie in `phase-g-pipeline.ts`/`engine.ts`). Remotion-Render ist rechenintensiv und kann lange laufen — Heartbeat/Lease/Abbruch (AbortSignal) muss durchdacht werden.
- **Sicherheits-/Pfadrisiken:** Remotion-Projekte können Assets laden; alle Eingabepfade müssen workspace-contained bleiben analog zu `assertWorkspaceMediaPath`/`workspaceMediaPath`. Keine absoluten Pfade aus User-Input ungeprüft.
- **Generated Prisma/Drift:** `src/generated/prisma/*` enthält Hinweise auf `CLIPFORGE_RENDER` (nicht im Source-Schema gesehen) — vor Schema-/JobType-Änderungen Drift klären, keine manuellen Edits an Generated.

## Offene Fragen (für Roadmap/Owner)
- Soll Remotion ein **neuer JobType** (z. B. `REMOTION_RENDER`) werden oder Teil von `PHASE_G_PIPELINE`? (empfohlen: neue, klar benannte Einheit wegen anderer Runtime)
- Wo liegen Remotion-Project-Roots/Assets serverseitig (innerhalb Repo vs. Workspace-Media vs. separater Storage)? Sicherheits- und Cleanup-Regeln definieren.
- Wer liefert „freigegebene Dashboard-Assets“ und in welchem Format/Lizenzstatus?