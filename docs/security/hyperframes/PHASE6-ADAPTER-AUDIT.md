# PHASE6 — HF-04 Unified Adapter Contracts Audit (MECE Cell P6)

- **Task-ID:** `PHASE6-HF04`
- **Agent:** `fullstack-integration` (read-only audit)
- **Datum (UTC):** 2026-12-16
- **Worktree:** `/tmp/opencode/hf-prod-engine`
- **Branch:** `feature/hf-production-engine`
- **HEAD (Start):** `b3954136e95a362841eaf3d4da9c629b50f21281`
- **HEAD (Ende):** `b3954136e95a362841eaf3d4da9c629b50f21281` (unverändert)
- **Dirty-Status bei Start/Ende (nicht von mir):** `M src/hyperframes-render.ts`, `M src/jobs.ts`, `M tests/hyperframes-runtime.test.ts`, `M tests/jobs.test.ts` (4 Zeilen). Keine dieser Dateien wurde geändert.
- **Schreibscope eingehalten:** nur diese Datei erstellt. Keine Src-Edits, kein Commit/Push, kein Haupt-Checkout/PR143, keine Installationen, keine externen Live-Aufrufe, keine Secrets.

## 0. Kommandos / Exit Codes (nur Read/Grep/Inspektion)

| # | Kommando (gekürzt) | Exit | Zweck |
|---|---|---:|---|
| 1 | `ls -la /tmp/opencode/hf-prod-engine \| head -30` | 0 | Worktree-Inventar |
| 2 | `cd ... && git status --short \| head -20` | 0 | Dirty-Status |
| 3 | `cd ... && git branch --show-current && git rev-parse HEAD` | 0 | Branch/HEAD Start |
| 4 | `sed -n '1,220p' src/render-pipeline-contracts.ts` | 0 | HF-04 Writer-Vertrag lesen |
| 5 | `sed -n '1,260p' tests/render-pipeline-contracts.test.ts` | 0 | Contract-Tests lesen |
| 6 | `sed -n '1,260p' src/hyperframes-contract.ts` | 0 | HyperFrames-Vertrag lesen |
| 7 | `sed -n '1,260p' src/hyperframes-render.ts` | 0 | HF Job-Wiring lesen |
| 8 | `ls -la src/agnes*; ls -la src/video/` | 0/0 | Agnes/Video-Inventar (kein `src/agnes*`, aber `src/video/agnes.ts`) |
| 9 | `sed -n '1,320p' src/remotion-render.ts` | 0 | Remotion-Adapter lesen |
| 10 | `sed -n '1,260p' src/remotion-templates.ts` | 0 | Remotion-Templates lesen |
| 11 | `sed -n '1,320p' src/video/agnes.ts` | 0 | Agnes-Adapter lesen |
| 12 | `sed -n '320,460p' src/remotion-render.ts` | 0 | Remotion Result/Completion lesen |
| 13 | `sed -n '1,260p' src/video/clipforge.ts` | 0 | ClipForge Health lesen |
| 14 | `sed -n '1,260p' src/video/clipforge-policy.ts` | 0 | ClipForge Policy lesen |
| 15 | `sed -n '1,260p' src/video/clipforge-approval.ts` | 0 | ClipForge Approval lesen |
| 16 | `sed -n '1,260p' src/video/clipforge-draft.ts` | 0 | ClipForge Draft lesen |
| 17 | `sed -n '1,260p' src/video/media-buffer-reservations.ts` | 0 | Buffer-Grenze lesen |
| 18 | `sed -n '1,260p' src/video/subtitles.ts` | 0 | Subtitle/ffmpeg-Grenze lesen |
| 19 | `sed -n '1,260p' src/hyperframes-ffprobe.ts` | 0 | Quality-Gate-Felder lesen |
| 20 | `sed -n '1,260p' src/hyperframes-runtime.ts` | 0 | Runtime/Evidence lesen |
| 21 | `sed -n '1,260p' docs/security/hyperframes/G1-ARTIFACT-SELECTION.md` | 0 | G1 Kontext (Pin) |
| 22 | `sed -n '1,220p' docs/security/hyperframes/G45-IMPLEMENTATION-REVIEW.md` | 0 | G4/G5 Kontext |
| 23 | `cat package.json \| sed -n '1,220p'` | 0 | Root-Deps/Lizenzfeld |
| 24 | `sed -n '460,560p' src/remotion-render.ts` | 0 | Remotion Audit/Completion lesen |
| 25 | `grep -n "render-pipeline-contracts" -R src tests` | 0 | Verbrauchsnachweis (nur Test) |
| 26 | `ls -la my-video/ && cat my-video/package.json` | 2 | Remotion-Projekt fehlt im Worktree |
| 27 | `grep -n "license" my-video/package.json package.json` | 0 | Kein Lizenzfeld belegt |
| 28 | `sed -n '260,360p' src/hyperframes-runtime.ts` | 0 | Result/Evidence/Quality lesen |
| 29 | `sed -n '1,120p' src/hyperframes-manifest.ts` | 0 | Manifest-Vertrag lesen |
| 30 | `ls tests \| grep -E 'remotion|agnes|clipforge|hyperframes|render-pipeline'` | 0 | Test-Inventar |
| 31 | `grep -n "^export " src/render-pipeline-contracts.ts` | 0 | Export-Inventar |
| 32 | `sed -n '1,120p' tests/remotion-contract-hardening.test.ts` | 0 | Remotion Contract-Hardening lesen |
| 33 | `sed -n '1,120p' tests/agnes.test.ts` | 0 | Agnes-Test lesen |
| 34 | `sed -n '1,120p' tests/clipforge-policy.test.ts` | 0 | ClipForge Policy-Test lesen |
| 35 | `grep -n "retryable" src/jobs.ts \| head -20` | 0 | Jobs retryable-Klassifikation |
| 36 | `grep -n "HYPERFRAMES_RENDER\|REMOTION_RENDER" src/jobs.ts \| head -20` | 0 | Job-Typ-Wiring |
| 37 | `ls -d node_modules ...; test -f node_modules/.bin/vitest` | 0 | node_modules/vitest nicht vorhanden |
| 38 | `git rev-parse HEAD; git branch --show-current; git status --short \| wc -l` | 0 | HEAD/Status Ende |

**Tests ausgeführt:** KEINE. `node_modules/` fehlt, `vitest-bin-missing` (Cmd 37). Targeted `vitest render-pipeline-contracts` daher **NOT_RUN (Umgebung nicht bereit)**.

## 1. Vertragsinventar je Engine

### 1.1 HyperFrames (lokaler Renderpfad, einziger HF-Render-Job)

| Aspekt | Vertrag / Ist | Datei:Zeile (Beleg) |
|---|---|---|
| Request-Schema | `hyperframesRenderPayloadSchema` (Zod): `inputHtmlPath` (string 1..500, lokal; kein Remote-Fetch laut Kommentar), `output{format:'mp4', fileName /^[A-Za-z0-9._-]+$/, width 320..3840 default 1280, height 240..2160 default 720, fps 1..60 default 30, durationSeconds? <=300}`, `profile PREVIEW|FINAL default PREVIEW`, `timeoutMs 1000..600000 default 120000`, `maxOutputBytes 1..500MB default 200MB`, `metadata` record(string/number/bool/null) optional. | `src/hyperframes-contract.ts:3-29` |
| Request-Validierung | Zod `safeParse` in Runtime; zusätzl. `assertNoRemoteRef` für `inputHtmlPath`; Payload auch in Job-Eingang validiert. | `src/hyperframes-runtime.ts:195-200`; `src/hyperframes-render.ts:71-74,104-111` |
| Job-Payload-Schema | `hyperframesJobPayloadSchema`: `render` (obiges Schema), `sourceMediaName?` SAFE_NAME, `manifestPath` default `docs/security/hyperframes/runtime-manifest.local-crostini.json`, `timeoutMs` 10k..3_600k default 300k. | `src/hyperframes-render.ts:25-33` |
| Result-Typ | `HyperframesRenderResult { ok, outputPath?, bytes?, sha256?, durationSeconds?, profile?, error?, evidence{...} }`. | `src/hyperframes-contract.ts:32-56` |
| Evidence-Felder | `command:'hyperframes'`, `args[]`, `startedAt`, `finishedAt`, `exitCode`, `signal`, `timedOut`, `stopRequested`, `killSwitchActive`, `leaseLost`, `stdoutTail`, `stderrTail`; Runtime ergänzt `manifest`, `quality`, `releaseIntent:'NOT_RELEASED'` in Evidence (dynamic). | `src/hyperframes-contract.ts:40-55`; `src/hyperframes-runtime.ts:310-343` |
| Quality/Manifest-Gate | ffprobe required in verified/production mode (`requireFfprobe` default follows `requireManifest`); `probeMp4`+`validateMp4Metadata`; quality object enthält ok/format/duration/width/height/fps/codecName/sizeBytes/sha256. SHA256-Abgleich tmp/final. | `src/hyperframes-runtime.ts:317-336`; `src/hyperframes-ffprobe.ts:90-175,177-237` |
| Error-Modell | String-Codes (`INVALID_*`, `REMOTE_REF_BLOCKED`, `PATH_*`, `INPUT_*`, `RUNTIME_NOT_VERIFIED:*`, `RUNTIME_MANIFEST_INVALID:*`, `BINARY_NOT_PINNED`, `BINARY_PATH_MISMATCH`, `SANDBOX_UNAVAILABLE:*`, `STOP_REQUESTED`, `KILL_SWITCH_ACTIVE`, `LEASE_LOST`, `BUDGET_BLOCKED`, `TIMEOUT`, `RENDER_FAILED:*`, `RENDER_NO_OUTPUT`, `OUTPUT_TOO_LARGE`, `QUALITY_GATE_*`, `OUTPUT_EXISTS:*`, `FINAL_SHA256_MISMATCH`). Kein strukturiertes retryable-Feld im Result; Retryability liegt im Job-Executor. | `src/hyperframes-runtime.ts:187-345`; `src/hyperframes-render.ts:170-176` |
| Budget-Bezug | Runtime fragt `getBudgetDecision()` vor Start und im Monitor-Loop; blockiert mit `BUDGET_BLOCKED`. Manifest-Policy verlangt `failClosed/pinnedBinaries/sandbox/networkIsolation`. Kein numerisches Budget-Schema im Request; Job hat `timeoutMs`, Render hat `maxOutputBytes/timeoutMs`. | `src/hyperframes-runtime.ts:131-174,201-208,257-297`; `src/hyperframes-manifest.ts:18-23` |
| Versionierung | Kein `version:'hf.v1'` Feld im HyperFrames-Request/Result; Profil-Enum `PREVIEW|FINAL` (eigen). Runtime-Manifest hat `manifestVersion:1`. | `src/hyperframes-contract.ts:3-56`; `src/hyperframes-manifest.ts:18-24` |
| Job-Wiring | `enqueueHyperframesRender` erstellt `HYPERFRAMES_RENDER`/`MEDIA`, idempotencyKey, maxAttempts 2, timeout. Executor: STOP/Kill vor Side-Effect, Manifest-Verify required binaries [hyperframes,ffmpeg,ffprobe,chromium,bwrap,prlimit,node], Sandbox+ffprobe+manifest required, Budget-Reservation aktuell hard-blocked `RESOURCE_BUDGET_RESERVATION_UNAVAILABLE`, Completion schreibt `releaseIntent:'NOT_RELEASED'`. | `src/hyperframes-render.ts:71-179`; `src/jobs.ts:24,955` |
| Release-Intent | Job block/audit/completion setzt `releaseIntent:'NOT_RELEASED'`; Runtime setzt `releaseIntent:'NOT_RELEASED'` bei Quality/Evidence-Pfaden. | `src/hyperframes-render.ts:129,165`; `src/hyperframes-runtime.ts:323,331,335,343` |

### 1.2 Remotion (lokaler CLI-Render-Worker)

| Aspekt | Vertrag / Ist | Datei:Zeile (Beleg) |
|---|---|---|
| Request-Schema | `remotionRenderPayload` (Zod): `compositionId` SAFE_ID, `outputName` SAFE_NAME, `project` enum `['my-video']` default, `profile` enum `PREVIEW|PREVIEW_PORTRAIT|DRAFT|PRODUCTION|PRODUCTION_PORTRAIT` default DRAFT, `frameRange?{start,end>=0}`, `inputProps` record default `{}`, `sourceMediaName?` SAFE_NAME, `timeoutMs` 10k..3_600k default 900k. | `src/remotion-render.ts:46-62` |
| Request-Validierung | Zod `safeParse`; Projekt-Allowlist (`my-video` only); required props per composition; `assertSafePath`/workspace path helpers downstream. | `src/remotion-render.ts:64-119,211-223,405-417` |
| Result-Typ | Lokales Interface `RenderResult { ok, outputPath?, bytes?, sha256?, durationSeconds?, error?, mediaSourceId? }` (kein Evidence-/Quality-Objekt, kein releaseIntent-Feld). | `src/remotion-render.ts:121-129` |
| Evidence-Felder (Ist) | Kein strukturiertes Evidence-Objekt. Stattdessen: Job payload result enthält `compositionId,profile,outputPath,bytes,sha256,durationSeconds,mediaSourceId,releaseStatus:'NOT_RELEASED'`; Audit-Events `remotion_render_started/completed/failed` mit Teilfeldern. Prozess stdout/stderr nur intern als truncated tails für Fehlerstring, nicht persistiert als Evidence. | `src/remotion-render.ts:461-519` |
| Error-Modell | String-Errors: `STOP_ACTIVE`, `KILL_SWITCH_ACTIVE`, `REMOTION_PROJECT_NOT_ALLOWED`, `INVALID_INPUT/OUTPUT_NAME`, `MISSING_REQUIRED_PROPS:*`, `TIMEOUT/LEASE_LOST/HEARTBEAT_FAILED/MONITOR_FAILED`, `REMOTION_RENDER_FAILED:*`, `REMOTION_RENDER_NO_OUTPUT`, `REMOTION_RENDER_OUTPUT_EXISTS:*`, `WORKSPACE_PATH_*`, `REMOTION_INVALID_PAYLOAD`. Executor markiert fast alle als `retryable:false` (`failJob` mit retryable false). | `src/remotion-render.ts:81-84,211-223,314-403,438-517` |
| Budget-Bezug | Nur `timeoutMs` im Payload + Prozess-Monitor-Timeout; keine CPU/RAM/PID/output-bytes/maxTmp Budgetstruktur. `--concurrency=1` hardcoded. Kein ResourceBudget-Objekt. | `src/remotion-render.ts:38-44,60,293-313,314-377` |
| Quality-Gate | Kein ffprobe/Metadata-Validation-Gate. Nur Existenz/Größe>0, sha256 berechnet, ffprobe-Duration best-effort (`ffprobeDurationSeconds` gibt `null` bei Fehler). | `src/remotion-render.ts:155-168,317-360` |
| Versionierung / ReleaseIntent | Kein `version`-Feld. `releaseStatus:'NOT_RELEASED'` nur im Job-Result-Payload (nicht schema-erzwungen). | `src/remotion-render.ts:476-490` |
| Job-Wiring | `enqueueRemotionRender` erstellt `REMOTION_RENDER`/`MEDIA`, maxAttempts 2, STOP/Kill-Check vor Enqueue. Executor fenced lease, STOP/Kill aware, monitored child process, no-clobber finalization, optional derived-media registration nur bei `sourceMediaName`. | `src/remotion-render.ts:101-119,404-536`; `src/jobs.ts:24,954` |
| Command/Runtime | Spawnt `process.execPath` mit `my-video/node_modules/@remotion/cli/remotion-cli.js render ...`; Browser `REMOTION_BROWSER_EXECUTABLE` env default `/usr/bin/chromium`; kein manifest-pinning, keine bwrap/prlimit-Sandbox, kein allowlist-pinned binary hash. | `src/remotion-render.ts:292-313` |

### 1.3 Agnes (externer Worker-Call, kein Render-Job-Adapter)

| Aspekt | Vertrag / Ist | Datei:Zeile (Beleg) |
|---|---|---|
| Request-Schema | Kein Zod-Schema. `agnesForm(prompt,duration)` validiert manuell: prompt string non-empty <=5000; duration in {4,5,6,8,10,12}. Feste Felder: `mode=t2v`, `video_width=720`, `video_height=1280`, `video_size=720P`. | `src/video/agnes.ts:9-19` |
| Result-Typ | `submitAgnesClip`/`agnesTask` geben `Promise<unknown>` zurück (JSON passthrough). Kein Evidence-/Output-/Hash-/Bytes-Vertrag. | `src/video/agnes.ts:36-52` |
| Evidence-Felder | Keine. Kein Command/Exit/Manifest/Quality/ReleaseIntent/Hash. | `src/video/agnes.ts:1-53` (kein Feld) |
| Error-Modell | Wirft einfache `Error` Strings: `INVALID_PROMPT`, `INVALID_DURATION`, `AGNES_DISABLED`, `INVALID_AGNES_WORKER_URL`, `AGNES_HTTP_<status>`, `INVALID_TASK_ID`. Kein retryable-Flag, keine Klassifikation. | `src/video/agnes.ts:10-51` |
| Budget-Bezug | Kein Budgetobjekt. Nur `fetch` timeout 15000ms + redirect error. | `src/video/agnes.ts:41-51` |
| Versionierung | Konstante `AGNES_FREE_MODEL='agnes-video-2.5-flash'`; Status hat `freeOnly:true`, `liveVerified:false`, `configured` bool. | `src/video/agnes.ts:3-8` |
| Job-Wiring | Kein Job-Executor/Enqueue in diesem Modul. `assertStopClear('agnes.submit')` vor Submit. Kein Kill-Switch/Lease/Heartbeat/Manifest-Gate. | `src/video/agnes.ts:36-42` |
| Grenzen/Mechanik | Worker-URL aus `process.env.AGNES_WORKER_URL`; muss http/https, kein user/pass/query/hash, pathname `/`; Pfade nur `/api/tasks/simple` und `/api/tasks/:id[/stop]`. Kein API-Key-Feld im Code; kein Model/Provider/User-Override-Parameter. | `src/video/agnes.ts:20-26,36-52` |

### 1.4 ClipForge (Health + Policy/Approval/Draft-Prereqs, keine Production-Dispatch)

| Aspekt | Vertrag / Ist | Datei:Zeile (Beleg) |
|---|---|---|
| Request/Health | `probeClipforge()` nur GET `https://ugc-clipforge.onrender.com/healthz`, timeout 15000, redirect error, erwartet exakt `OK` (max 16 bytes). Kein Render-Request-Schema. | `src/video/clipforge.ts:1-34` |
| Status | `clipforgeStatus()`: enabled via `CLIPFORGE_ENABLED==='true'`, `freeOnly:true`, `productionEnabled:false`, `liveVerified:false`. | `src/video/clipforge.ts:6-9` |
| Policy-Evidence (Input) | `ClipforgeEvidence` interface: `workspaceId`, `projectWorkspaceId`, `approvalWorkspaceId`, `approved`, `freeEntitlementVerified`, `estimatedCostCents`, `paidFallback`, `assetsRightsVerified`. `assertClipforgePolicy` erzwingt STOP clear + workspace match + approved + free-only (0 cents, no paid fallback) + rights verified. | `src/video/clipforge-policy.ts:5-28` |
| Approval-Gate | `assertClipforgeJobApproval` (read-only): prüft enabled, STOP, Kill-Switch, Job existiert/workspace/category clipforge, Approval entity `clipforge_job` approved nicht revoked/abgelaufen, decidedBy/At vorhanden; nochmal STOP nach DB-Lesen. Kein Dispatch. | `src/video/clipforge-approval.ts:7-28` |
| Draft-Job-Erstellung | `createClipforgeDraft` validiert input, STOP/Kill-Switch, Asset gehört Workspace, idempotent upsert Job `CLIPFORGE_RENDER` category `clipforge` status `WAITING_FOR_APPROVAL`, maxAttempts 1, payload `{assetId,script,estimatedCostCents:0,productionEnabled:false}`. Kein externer Call. | `src/video/clipforge-draft.ts:9-32` |
| Result/Evidence/Quality | Keine Result-/Evidence-/Quality-Schemas. Kein Output-Pfad/Bytes/Hash/ffprobe. | `src/video/clipforge*.ts` (kein entsprechendes Feld) |
| Error-Modell | String Errors (`CLIPFORGE_DISABLED`, `STOP_ACTIVE`, `CLIPFORGE_WORKSPACE_MISMATCH`, `CLIPFORGE_APPROVAL_REQUIRED`, `CLIPFORGE_FREE_ONLY_REQUIRED`, `CLIPFORGE_ASSET_RIGHTS_REQUIRED`, `CLIPFORGE_KILL_SWITCH`, `CLIPFORGE_JOB_NOT_FOUND`, `CLIPFORGE_INVALID_DRAFT`, `CLIPFORGE_ASSET_NOT_FOUND`). Kein retryable-Flag. | `src/video/clipforge-policy.ts:18-28`; `clipforge-approval.ts:10-27`; `clipforge-draft.ts:11-30` |
| Budget-Bezug | Nur Policy-Felder `estimatedCostCents===0`, `paidFallback===false`; kein Laufzeit-ResourceBudget. | `src/video/clipforge-policy.ts:23-26` |
| Versionierung | Keine. | n/a |

### 1.5 Adapter-Grenzen (relevant)

| Komponente | Grenze / Vertrag | Datei:Zeile |
|---|---|---|
| Media buffer reservation | Workspace+idempotency+bytes validiert, `assertMediaBufferCapacity`, STOP/Kill-Switch, DB RPC `reserve_media_buffer`; kein Upload-Beweis. | `src/video/media-buffer-reservations.ts:18-45` |
| Subtitles/ffmpeg | `writeSrt` reine lokale Datei; `burnSubtitles` ruft immer ffmpeg auf, fehlendes Binary => `FFMPEG_NOT_CONFIGURED`; Pfad-Validierung/Output-Verify via clipping helpers. Kein Remote-Input. | `src/video/subtitles.ts:1-152` |
| HyperFrames ffprobe quality | Reiner lokaler ffprobe spawn (`-print_format json`), validiert MP4/codec/duration/dimensions/fps/sha256; Fehler als `FFPROBE_*`. | `src/hyperframes-ffprobe.ts:90-237` |

## 2. Unified-Schema-Abgleich (`src/render-pipeline-contracts.ts`)

### 2.1 Tatsächliche Exporte (HF-04 Writer, Commit laut Task 2ded581)

Quelle: `src/render-pipeline-contracts.ts:8-139` (Export-Liste per grep bestätigt).

| Export | Art | Zweck |
|---|---|---|
| `CONTRACT_VERSION='hf.v1'` | const | Versions-Literal für alle Schemas |
| `RenderErrorSchema` / `RenderError` | Zod+Type | code/message/retryable/stage/details |
| `ResourceBudgetSchema` / `ResourceBudget` | Zod+Type | timeout/cpu/memory/pids/output/tmp |
| `AssetManifestSchema` / `AssetManifest` | Zod+Type | assets[] id/kind/path/sha256/bytes/mimeType |
| `AnimationSchema`, `LayerSchema`, `SceneSchema`, `AudioTrackSchema`, `CaptionTrackSchema`, `TimelineSchema`/`Timeline` | Zod+Type | Composition/Timeline-Struktur |
| `CompositionSchema` / `Composition` | Zod+Type | version/id/name/timeline/assets/metadata |
| `RenderRequestSchema` / `RenderRequest` | Zod+Type | requestId/workspaceId/composition/profile/output/budget/manifestPath/idempotencyKey/releaseIntent |
| `RenderEvidenceSchema` / `RenderEvidence` | Zod+Type | requestId/jobId/leaseId/startedAt/finishedAt/manifest/quality/sha256/bytes/releaseIntent |
| `QualityReportSchema` / `QualityReport` | Zod+Type | ok/ffprobe/checks[]/releaseIntent |
| `RenderResultSchema` / `RenderResult` | Zod+Type | requestId/ok/outputPath/bytes/sha256/evidence/quality/error/releaseIntent |
| `RuntimeManifestSchema` / `RuntimeManifest` | Zod+Type | manifestVersion 1, policy, binaries status map |
| `SkillManifestSchema` / `SkillManifest` | Zod+Type | HF-SKILL-### Metadaten/Budget/Boundaries |

**Verbrauchsnachweis:** `grep -R "render-pipeline-contracts" src tests` => nur `tests/render-pipeline-contracts.test.ts:2` importiert. **Kein Adapter/Job/Runtime importiert die Unified-Contracts.**

### 2.2 Mapping: Unified-Export vs. Engine (Ist)

Legende: **V** = verdrahtet/äquivalent genutzt, **D** = nur deklariert (kein Adapter-Verbrauch), **A** = abweichend eigene Wahrheit, **F** = fehlt.

| Unified-Export | HyperFrames | Remotion | Agnes | ClipForge |
|---|---|---|---|---|
| `CONTRACT_VERSION` (`hf.v1`) | F/A (kein Version-Feld) | F | F | F |
| `RenderRequestSchema` | A. Eigener `hyperframesRenderPayloadSchema` (inputHtmlPath/output dims/profile PREVIEW|FINAL/timeout/maxOutputBytes/metadata). Kein requestId/workspaceId/composition/budget/manifestPath/idempotencyKey/releaseIntent. | A. Eigener `remotionRenderPayload` (compositionId/outputName/project/inputProps/frameRange/sourceMediaName/timeoutMs). | F. Nur Funktionsargs prompt/duration. | F. Kein Render-Request; Draft/Policy/Approval getrennt. |
| `Composition/Timeline/Scene/Layer/Asset` | F. Kein Composition-Graph; HTML-Input-Pfad. | F/A. Nutzt compositionId + inputProps + templates registry, nicht Timeline-Schema. | F. | F. |
| `ResourceBudgetSchema` | F/A. Nur timeout/maxOutputBytes + runtime budget callback + manifest policy; keine einheitliche Budget-Struktur. | F. Nur timeoutMs/concurrency=1. | F. Nur 15s fetch timeout. | F. Nur `estimatedCostCents==0` Policy. |
| `RenderEvidenceSchema` | A teilw. Eigenes Evidence vorhanden (command/args/timestamps/exit/signal/stop/kill/lease/tails) plus manifest/quality/releaseIntent dynamisch; aber keine version/requestId/jobId/leaseId/sha256/bytes Struktur wie Schema. | F. Keine Evidence-Struktur; nur Audit-Events + Job payload result. | F. | F. |
| `QualityReportSchema` | A teilw. ffprobe-Quality wird erzeugt (ok + mp4 metadata), aber nicht als `QualityReportSchema` (kein version/checks[]/releaseIntent-Objektform). | F. ffprobe nur duration best-effort, kein Quality-Report. | F. | F. |
| `RenderResultSchema` | A. Eigener `HyperframesRenderResult` (kein version/requestId, kein verschachteltes error-Objekt, quality/evidence lose typisiert). | A. Lokales `RenderResult` + Job payload `releaseStatus:'NOT_RELEASED'`; kein Schema. | F (`unknown`). | F. |
| `RenderErrorSchema` | F. Fehler als Strings/Codes, kein {version,code,message,retryable,stage,details}. | F. Fehler als Strings; retryable implizit im Executor. | F. Error-Strings. | F. Error-Strings. |
| `RuntimeManifestSchema` | A. Eigene `runtimeManifestSchema` in `hyperframes-manifest.ts` (sehr ähnlich: manifestVersion/policy/binaries/status) aber eigener Typ/Ort; nicht importiert aus unified contracts. | F. Kein Manifest. | F. | F. |
| `SkillManifestSchema` | D. Kein Skill-Adapter/Registry-Verbrauch gefunden. | D. | D. | D. |

### 2.3 Drift-Risiken (zwei Wahrheiten)

1. **Zwei HyperFrames-Contract-Wahrheiten:** `src/hyperframes-contract.ts` (real genutzt von runtime/render, Profile PREVIEW|FINAL, HTML-input) vs. `src/render-pipeline-contracts.ts` (HF-04 unified, Composition/Timeline/Budget/RequestId/Profile DRAFT/PRODUCTION…, nicht genutzt). Feldnamen/Enums/Shapes inkompatibel (`output.fileName` Regex unterschiedlich: HF contract erlaubt `.`, unified erlaubt nur `[A-Za-z0-9._-]` in `SafeName` aber andere Semantik; profile sets divergieren; request envelope divergiert). Risiko: künftige Adapter/Tests validieren gegen falschen Vertrag.
2. **RuntimeManifest doppelt modelliert:** `hyperframes-manifest.ts` (realer Gate) vs. `RuntimeManifestSchema` in unified contracts (Deklaration). Beide ähnlich, aber nicht identisch gekoppelt; Änderungen können auseinanderlaufen.
3. **ReleaseIntent zweifach/inkonsistent kodiert:** Unified erzwingt `releaseIntent:'NOT_RELEASED'` literal auf Request/Evidence/Quality/Result. HyperFrames setzt es ad-hoc in runtime/render; Remotion setzt `releaseStatus:'NOT_RELEASED'` (anderer Feldname) im Job-Payload; Agnes/ClipForge haben nichts.
4. **Error-Form driftet:** Unified will strukturiertes `{code,message,retryable,stage,details}`; alle Adapter liefern Strings. Jobs-Lifecycle entscheidet retryable separat (`failJob`/executor), nicht der Adapter-Result.
5. **Quality/Evidence nicht standardisiert:** Nur HyperFrames hat echtes ffprobe-Gate + manifest evidence; Remotion hat best-effort ffprobe duration ohne Gate; Agnes/ClipForge keine.
6. **Kein Adapter konsumiert Unified Contracts:** Dadurch keine Compile-/Runtime-Absicherung gegen Drift; Contract-Test deckt nur Schema selbst.

## 3. Verfügbarkeit / Free-Only je Engine (belegt)

| Engine | Lokaler/Runtime-Status (belegt) | Free-Only / Lizenz / Kosten | Evidenz |
|---|---|---|---|
| **HyperFrames** | Lokal gepinnt/manifest-gated. G1 pinnt npm `hyperframes@0.10.46` (SHA256/SHA512/SHA1 belegt), Tag `v0.10.46`/Commit `3eaf9df9...`; Provisionierung nicht ausgeführt. Runtime erfordert verifiziertes Manifest + gepinnte absolute Binaries + Sandbox + ffprobe + Budget-Decision; aktueller Executor blockt zusätzlich mit `RESOURCE_BUDGET_RESERVATION_UNAVAILABLE` und `RUNTIME_NOT_VERIFIED` bei fehlendem Manifest. | Free-only Guard/No-Telemetry/No-Download als G4/G5-Anforderung dokumentiert; tatsächliche lokale Runtime noch nicht vollständig verifiziert (G2/G3/G4/G6 offen laut G1). Lizenz: Upstream Apache-2.0 laut G1-Kontext; im Repo kein HyperFrames-Laufzeitpaket eingebettet. | `docs/security/hyperframes/G1-ARTIFACT-SELECTION.md:1-60,67-75,170-176`; `src/hyperframes-render.ts:122-169`; `src/hyperframes-runtime.ts:227-297` |
| **Remotion** | Code erwartet lokales Projekt `my-video` und CLI-Binär `my-video/node_modules/@remotion/cli/remotion-cli.js`; `projectRoot()` allowlistet nur `my-video`. Im Worktree existiert `my-video/` **nicht** (`ls my-video/` Exit 2). Root `package.json` enthält keine Remotion-Dependency. | **Lizenz: UNKNOWN aus Repo-Belegen.** Kein `license`-Feld im Root-`package.json` gefunden; kein `my-video/package.json` vorhanden. Remotion-Lizenzbedingungen können daher nicht repo-belegt bestätigt werden. Kein externer Aufruf im Codepfad außer lokalem CLI-Spawn; aber Ausführbarkeit/Lizenz ungeklärt. | `src/remotion-render.ts:81-99,292-306`; Cmd 26 Exit 2; `package.json:1-80` (keine remotion deps) |
| **Agnes** | Externer Worker per `AGNES_WORKER_URL` (http/https, kein user/pass/query/hash, pathname `/`), Endpunkte `/api/tasks/simple` und `/api/tasks/{id}`. Kein lokaler Binary-/Manifest-Pfad. Status meldet `configured` nur bei gesetzter URL, `liveVerified:false`. | **Free-only: BLOCK (nicht lokal/frei repo-belegt).** Code setzt `freeOnly:true`/Modell `agnes-video-2.5-flash` als Preset-Absicht, aber tatsächlicher Dienst ist externer Endpoint (URL env-gesteuert). Keine Kosten-/Entitlement-Verifikation, keine Rechte-/Approval-/Budget-Gates im Modul. Keine Secrets im Code ausgegeben; Mechanik nur URL+POST/GET. | `src/video/agnes.ts:3-53` |
| **ClipForge** | Health-Probe hart auf `https://ugc-clipforge.onrender.com/healthz`. Draft/Approval/Policy nur DB-seitige Prereqs; `productionEnabled:false`, `liveVerified:false`. Kein Production-Dispatch-Code. | **Free-only: BLOCK für Production/Live-Nutzung, eingeschränkt "free-only prerequisite" nur als Policy.** Code verlangt enabled+STOP+workspace match+approved+freeEntitlementVerified+estimatedCostCents==0+paidFallback==false+assetsRightsVerified; aber externer Health-Endpoint und keine verifizierte lokale/free Runtime. | `src/video/clipforge.ts:3-34`; `src/video/clipforge-policy.ts:18-28`; `src/video/clipforge-draft.ts:24-31` |

## 4. Nicht verfügbare Engines — explizit blockiert

| Engine | Verifizierbar lokal+frei+vollständig? | Exakter Blockiergrund (belegt) | Vorschlag Unified-Status/ErrorCode (nur Vorschlag) |
|---|---|---|---|
| HyperFrames (Render-Ausführung) | **NEIN (derzeit blockiert, aber lokal pinning vorhanden)** | Runtime/Job fail-closed: Manifest fehlt/nicht verifiziert => `RUNTIME_NOT_VERIFIED:*` / `RUNTIME_MANIFEST_REQUIRED`; Budget-Reservation im Job hart blockiert `RESOURCE_BUDGET_RESERVATION_UNAVAILABLE`; Sandbox/ffprobe/binary pinning erforderlich. | `RenderResult.ok=false`, `error={code:"AVAILABILITY_BLOCKED", message:"HYPERFRAMES_RUNTIME_NOT_VERIFIED", retryable:false, stage:"preflight"|"budget"}`; Evidence.releaseIntent=`NOT_RELEASED`. |
| Remotion | **NEIN** | `my-video` Projekt fehlt im Worktree (Cmd 26 Exit 2); CLI-Pfad wird hart erwartet; keine manifest-gepinnten Binaries/Sandbox/Quality-Gate; Remotion-Lizenz im Repo nicht belegt (UNKNOWN). | `AVAILABILITY_BLOCKED` mit reason `REMOTION_PROJECT_MISSING` / `REMOTION_LICENSE_UNKNOWN` (je nach Gate), `retryable:false`, stage `preflight`. |
| Agnes | **NEIN** | Externer Worker via env URL; kein lokaler Runtime-Nachweis; keine Free-Entitlement/Cost/Approval/Lease/Kill-Switch/Quality Evidenz im Adapter; `liveVerified:false`. | `AVAILABILITY_BLOCKED` reason `EXTERNAL_PROVIDER_UNVERIFIED` oder `AGNES_FREE_ONLY_UNPROVEN`, `retryable:false` (bis Policy/Evidence vorhanden), stage `provider_preflight`. |
| ClipForge | **NEIN (Production-Dispatch)** | Production explizit disabled (`productionEnabled:false`); nur Health/Draft/Approval-Policy; externer health endpoint; Dispatch ohne vollständige serverseitige Evidence nicht erlaubt. | `AVAILABILITY_BLOCKED` reason `CLIPFORGE_PRODUCTION_DISABLED` / `EXTERNAL_PROVIDER_UNVERIFIED`; für Policyfehler bestehende `CLIPFORGE_*` Codes auf `RenderError.code` mappen, `retryable:false`. |

*Vorschlag ist kein Code-Change; keine bestehende Engine darf dadurch still "available" werden.*

## 5. Minimales Vereinheitlichungs-Design (Vorschlag, keine Codeänderung)

### 5.1 Ziel

Ein gemeinsamer, fail-closed Adapter-Vertrag (HF-04) für Request/Result/Evidence/Quality/Error/Budget, ohne zweite Queue/Engine. HyperFrames-Vertrag bleibt führend für HyperFrames-spezifische Runtime-Gates; Unified Contract wird additive Hülle/Normalisierung.

### 5.2 Vorgeschlagene Ergänzungen in `src/render-pipeline-contracts.ts` (Writer-Besitz, Koordination nötig)

| Feld/Typ (Vorschlag) | Begründung / Evidenz | Wirkung |
|---|---|---|
| `AvailabilityStatusSchema = enum('AVAILABLE','BLOCKED','UNKNOWN')` + `availabilityReasonCode`/`availabilityDetail` auf Result/Evidence | Expliziter Block-Zustand für nicht lokal/frei verifizierbare Engines (Agnes/ClipForge/Remotion aktuell). | Macht "nicht verfügbar" maschinenlesbar statt implizit. |
| `RenderErrorSchema.code` als engerer String-Union/Namespace-Konvention (`AVAILABILITY_BLOCKED`, `INVALID_INPUT`, `STOP_ACTIVE`, `KILL_SWITCH_ACTIVE`, `LEASE_LOST`, `BUDGET_BLOCKED`, `RUNTIME_NOT_VERIFIED`, `QUALITY_GATE_FAILED`, `TIMEOUT`, `RENDER_FAILED`) + `retryable` Pflichtregel | Adapter geben aktuell Strings; Jobs entscheiden retryable (`src/jobs.ts:518-536`). | Einheitliche Klassifikation; Executor kann mappen, ohne zweite Wahrheit. |
| `QualityReportSchema.checks` um standardisierte Check-Namen (`ffprobe`, `sha256_match`, `duration`, `dimensions`, `codec`) erweitern (Dok-konvention) | HyperFrames hat ffprobe/sha256/metadata (`src/hyperframes-runtime.ts:317-336`); Remotion nur duration best-effort. | Vergleichbare Quality-Evidence. |
| `RenderEvidenceSchema` um `command`, `args[]`, `exitCode`, `signal`, `stdoutTail`, `stderrTail`, `timedOut`, `stopRequested`, `killSwitchActive`, `leaseLost`, `binaryManifestHash?` ergänzen | HyperFrames-Evidence hat diese Felder (`hyperframes-contract.ts:40-55`); Unified hat sie nicht. | Keine Evidence-Verlust bei Normalisierung. |
| `RenderRequestSchema.profile` um engine-spezifische Profile-Strategie klären: entweder gemeinsamer Superset oder `profile` + `engineProfile` | Drift PREVIEW/FINAL (HF) vs PREVIEW/DRAFT/PRODUCTION_* (Remotion/Unified). | Verhindert Enum-Drift. |
| `RenderResultSchema` um `releaseStatus` alias/Kompat oder nur `releaseIntent` kanonisch + `artifactRegistered:boolean/mediaSourceId?` | Remotion nutzt `releaseStatus:'NOT_RELEASED'`; HF nutzt `releaseIntent`. | Release-Intent eindeutig. |
| `EngineIdSchema = enum('hyperframes','remotion','agnes','clipforge')` und optional `engine` in Request/Result/Evidence | Adapterübergreifende Auswertung. | Eindeutige Zuordnung. |
| `RuntimeManifestSchema` entweder direkt aus `hyperframes-manifest.ts` importieren/re-exporten oder umgekehrt (eine Quelle) | Doppelte Manifest-Schemas (`render-pipeline-contracts.ts:118-123`, `hyperframes-manifest.ts:18-37`). | Eine Manifest-Wahrheit. |

### 5.3 Adapter-Schreibstellen (Vorschlag, betroffen bei Umsetzung)

| Engine | Betroffene Datei/Funktion (Ist) | Nötige Anpassung |
|---|---|---|
| HyperFrames | `src/hyperframes-contract.ts` (`buildHyperframesCommand`, Result/Evidence Typ), `src/hyperframes-runtime.ts` (`runHyperframesRender` Rückgabe/Evidence/Errors), `src/hyperframes-render.ts` (`executeHyperframesRenderJob` Error/complete payload) | Adapter-Mapper auf Unified Result/Evidence/Error; Error-Strings in RenderError-Objekte normalisieren; Budget/Availability preflight explizit; releaseIntent/requestId/jobId/leaseId vereinheitlichen. |
| Remotion | `src/remotion-render.ts` (`remotionRenderPayload`, `buildRemotionRenderPlan`, `runRemotionRender`, `executeRemotionRenderJob`) | Request/Result/Evidence/Quality/Error normalisieren; ffprobe-Quality-Gate ergänzen; `releaseStatus` -> `releaseIntent`; Missing-project/license als `AVAILABILITY_BLOCKED` vor Side-Effect. |
| Agnes | `src/video/agnes.ts` (`agnesStatus`, `agnesForm`, `submitAgnesClip`, `agnesTask`) | Kein Live-Call ohne Preflight-Contract: Provider-Availability/Evidence/Error-Objekt; external unverified => BLOCK. Wenn je angebunden: Request/Result-Schema + idempotency + approval + rights + cost proof + STOP/Kill. |
| ClipForge | `src/video/clipforge.ts`, `clipforge-policy.ts`, `clipforge-approval.ts`, `clipforge-draft.ts` | Policy/Approval/Draft in einheitliche Preflight-Resultate mappen; `CLIPFORGE_*` zu `RenderError`/`AVAILABILITY_BLOCKED`; keine Dispatch-Implementierung ohne neue Freigabe. |
| Jobs-Lifecycle | `src/jobs.ts` (`failJob`/transition/JobType handling) | Optional Mapping-Hilfe für retryable Klassifikation aus RenderError; keine neue Queue/Engine. |

### 5.4 Reihenfolge / Koordination

1. **Vor Implementierungscommit (Writer/Koordination):** `src/render-pipeline-contracts.ts` ist Writer-Besitz (HF-04). Erst Contract-Erweiterung + Decision (HyperFrames-leading vs unified-leading) abstimmen; keine parallele zweite Wahrheit.
2. **Dann Adapter-Mapping:** HyperFrames zuerst (bereits evidence/quality/manifest reich), danach Remotion, danach Agnes/ClipForge nur Preflight/Blocked-Adapter (kein externer Live-Pfad).
3. **Tests zuerst ergänzen (neue Testdatei, kein Writer-File edit):** Contract-Adapter-Mapping Tests gegen bestehende Exporte können als neuer Test vorgeschlagen werden; nicht umgesetzt.
4. **Nicht tun:** keine neue Queue/Engine, keine externen Calls, keine Remotion-Lizenzannahme, keine Agnes-Prod-Anbindung.

## 6. Testabdeckung

### 6.1 Vorhandene Contract-Tests

| Test | Inhalt (belegt) | Positiv/Negativ/Adversarial |
|---|---|---|
| `tests/render-pipeline-contracts.test.ts` | Akzeptiert validen `RenderRequest` (hf.v1, DRAFT, budget, composition/timeline); lehnt path traversal/absolute/URL in `output.fileName` ab; lehnt falsche Version `hf.v2` und oversized/zu kleine Budgets ab; validiert `RuntimeManifestSchema` und `SkillManifestSchema` (inkl. invalid skill id/empty securityBoundaries); erzwingt `releaseIntent='NOT_RELEASED'` auf Quality/Result. | Positiv + Negativ + Adversarial (path traversal) |

### 6.2 Adapter-Testabdeckung (Ist)

| Engine | Vorhandene Tests | Contract-Lücke |
|---|---|---|
| HyperFrames | `hyperframes-runtime.test.ts`, `hyperframes-manifest.test.ts`, `hyperframes-ffprobe.test.ts`, `hyperframes-sandbox.test.ts`, `hyperframes-freeonly-guard.test.ts`, `hyperframes-resource-governance.test.ts` | Kein Test gegen `render-pipeline-contracts.ts`; kein Mapping-Test HyperFrames-Result/Evidence -> Unified Schema; kein `RenderError`-Objekt-Test. |
| Remotion | `remotion-contract-hardening.test.ts`, `remotion-lifecycle.test.ts`, `remotion-e2e-job.test.ts` | Kein Unified-Contract-Test; keine Schema-Validierung für result/evidence/quality/releaseIntent/error; keine Missing-project/license preflight contract tests. |
| Agnes | `agnes.test.ts` (nur Form/Preset/invalid prompt-duration) | Kein Request/Result/Evidence/Error/Budget/Availability-Contract; kein STOP/Kill/Workspace/Approval-Contract. |
| ClipForge | `clipforge-policy.test.ts`, `clipforge-approval.test.ts`, `clipforge-draft.test.ts`, `clipforge-health.test.ts`, `clipforge-job-isolation.test.ts` | Kein Unified RenderRequest/Result/Evidence/Quality Contract; nur Policy/Isolation/Health. |

### 6.3 Fehlende Contract-Tests / Soll-Fixtures (Vorschlag)

Minimal je Engine 1 Positiv + 1 Negativ-Request (als Soll-Liste, nicht umgesetzt):

| Engine | Positiv-Fixture (Soll) | Negativ-Fixture (Soll) |
|---|---|---|
| HyperFrames | Valid unified request mapped to HF payload: `version=hf.v1`, requestId/ws, composition minimal timeline, profile PREVIEW, output mp4 safe name, budget valid, releaseIntent NOT_RELEASED, manifestPath safe relpath -> normalized result has evidence+quality+NOT_RELEASED. | Missing/invalid manifest or budget decision unavailable -> `AVAILABILITY_BLOCKED`/`RUNTIME_NOT_VERIFIED`, retryable false, no success. |
| Remotion | Valid DRAFT request for known composition with required props and existing local project fixture -> result NOT_RELEASED with bytes/hash/quality evidence. | Missing project / disallowed path / missing required props -> structured error (`AVAILABILITY_BLOCKED` or `INVALID_INPUT`), no output artifact. |
| Agnes | Preflight-only request in "disabled/unconfigured external provider" context returns blocked contract result (no network). | Any attempt with unknown/unverified external endpoint or non-free signal -> `AVAILABILITY_BLOCKED`/`CLIPFORGE_FREE_ONLY_REQUIRED`-Äquivalent (`EXTERNAL_PROVIDER_UNVERIFIED`), retryable false. |
| ClipForge | Policy-complete evidence + disabled production => blocked-but-well-formed preflight result (`production disabled`), no dispatch. | Workspace mismatch / approval missing / estimatedCostCents!=0 / paidFallback true / rights false -> mapped `RenderError.code=CLIPFORGE_*` or unified equivalent, retryable false. |

Zusatz-Fixtures (cross-engine): RenderError retryable Klassifikation (`STOP_ACTIVE/KILL_SWITCH_ACTIVE/LEASE_LOST/BUDGET_BLOCKED/AVAILABILITY_BLOCKED` => non-retryable default), releaseIntent!=NOT_RELEASED reject, path traversal reject, version mismatch reject.

## 7. Risiken & Reihenfolge

| Risiko | Schwere | Beleg | Reihenfolge |
|---|---:|---|---|
| Zwei Vertragswahrheiten (HF contract vs unified) blocken saubere Adapter-Integration | Hoch | `src/hyperframes-contract.ts` vs `src/render-pipeline-contracts.ts`; kein Adapter nutzt unified | Vor HF-04 Implementierung klären (Writer-Entscheid) |
| Unified Contract nicht runtime-wirksam | Hoch | Grep: nur Test importiert unified contract | Nach Contract-Decision: Adapter-Mapping + Tests |
| Remotion nicht lokal verifizierbar (Projekt fehlt) und Lizenz UNKNOWN | Hoch | `my-video/` fehlt (Exit 2); kein Lizenzfeld belegt | BLOCK bis Projekt/Lizenz lokal belegt; nur Preflight-Contract vorher |
| Agnes extern/unverified, aber Status trägt `freeOnly:true` | Hoch | `src/video/agnes.ts:3-53` | BLOCK für Live-Nutzung; Contract muss extern/unverified als blocked ausweisen |
| ClipForge externer Health + production disabled | Mittel/Hoch | `src/video/clipforge.ts:3-34` | BLOCK für Dispatch; nur Policy-Preflight normalisieren |
| HyperFrames Runtime trotz Vertrag vorhanden nicht ausführbar (Manifest/Budget) | Mittel | `src/hyperframes-render.ts:122-169` | Runtime/Budget-Reservation erst nach G2/G3/G4/G6/Manifest-Freigabe |
| Fehlerklassifikation inkonsistent (String vs retryable Objekt) | Mittel | Adapter Strings; `src/jobs.ts:518-536` retryable Logik | Bei HF-04 Mapping vereinheitlichen |
| Quality/Evidence drift (HF stark, Remotion schwach, andere none) | Mittel | `hyperframes-runtime.ts:317-343`, `remotion-render.ts:155-168,476-490` | QualityReport/Evidence Normalisierung pro Adapter |

## 8. Audit-Urteil (HF-04)

- **Unified Contract vorhanden:** JA (`src/render-pipeline-contracts.ts`, 139 Z., Zod+TS, versioniert `hf.v1`).
- **Unified Contract von Adaptern konsumiert:** NEIN (nur Testimport).
- **HyperFrames als einziger realer runtime-gated Renderpfad:** JA, aber execution derzeit fail-closed blockiert (Manifest/Budget).
- **Remotion/Agnes/ClipForge contract-unified:** NEIN.
- **Nicht lokal+frei+vollständig verifizierbare Engines explizit blockiert:** JA im Audit (dieses Dokument); im Code teils implizit/anders benannt, nicht als einheitlicher `AVAILABILITY_BLOCKED`-Contract.

**Gesamtstatus:** `BLOCKED_FOR_IMPLEMENTATION` — kein Implementierungscommit in dieser Zelle. Nächster sicherer Schritt: Writer-Entscheid zur Contract-Wahrheit (hyperframes-contract vs unified render-pipeline-contracts) + additive Contract-Erweiterung im Writer-File, danach adapterweise Mapping-Tests/Preflight-Normalisierung.
