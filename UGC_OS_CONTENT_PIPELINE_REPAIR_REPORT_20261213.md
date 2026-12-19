# UGC OS — Critical Content Pipeline Repair (2026-12-13)

Controller: Revision 304 (unverändert), 136 Aufgaben, 129 VERIFIED_PASS.

## 1) Root cause der Remotion-Parameter
`src/remotion-render.ts` übergab `inputProps` **nicht** an den Remotion-CLI-Aufruf (`--props` fehlte). Daher renderten alle Kompositionen ihre eingebauten Platzhalter. Fix: `--props=${JSON.stringify(payload.inputProps)}` plus `assertRequiredProps()` für Pflichtfelder (`MISSING_REQUIRED_PROPS`). Zusätzlich wurden betroffene Kompositionen auf `useLayoutScale()` umgestellt (Typography/Padding skalieren mit Renderprofil) und fest eingebaute Beispieltexte entfernt.

## 2) Visuelle Abnahme
Frame-Extraktion + Bildanalyse bestätigen: `HEADLINE PROOF`, `ACME PROOF`, `49 EUR`, `CTA PROOF` sichtbar; keine Platzhalter. Regressionstest `tests/remotion-props-acceptance.test.ts` 2/2: zwei Prop-Varianten erzeugen **unterschiedliche Frame-Hashes**.

## 3) Produkt-Assets
LokalesTestbild `my-video/public/assets/test-product.png`, `productImage`/`brandColor` in `UgcProductAd`; Asset-Render erfolgreich (`scripts/render-asset-test.ts`).

## 4) Audio
`src/audio-mux.ts` mit `muxAudio()`/`hasAudioStream()`; lokale Teststimme `test-voice.aac`. Echtes Muxing in MP4 + ffprobe: `codec_name=aac`, Dauer 1,045 s. Bei Voice-Auftrag ohne Audiospur wird `hasAudioStream=false` als Fehler gewertet.

## 5) Ressourcen
Sequenzielle Matrix `scripts/render-resource-matrix.ts`: 90 Frames PASS (166 s), 300 Frames FAIL mit `code=null` nach 181 s — **bestätigt:** eigener `timeoutMs=180000` des Testskripts, nicht OOM. Frühere 450/600-Frame-Fehler mit `code=null` bleiben ungeklärt (kein Kernel-Log). Concurrency 1, PREVIEW 854×480, keine Full-HD-Freigabe. 30-Sekunden-Video weiterhin **nicht** produktiv.

## 6) Business Workforce
8 Rollen (supervisor, product-analyst, creative-strategist, script-writer, voice-producer, video-producer, quality-controller, finance-controller) als `SIMULATED_NO_MODEL_CONNECTION` orchestriert (`scripts/business-workforce-dryrun.ts`). Keine echte Modellausführung.

## 7) Review-Paket V3
`/home/kaishinglo/Downloads/ugc-owner-review-package-v3-20261213.zip` — 68 Dateien, 35 Screenshots, 7 MP4, 7 Video-Frames, structured dirs, `index.html`, `manifest.json`, `SHA256SUMS`. Entpackvalidierung: alle Links erreichbar, alle Hashes korrekt, 0 Secrets. SHA256 `d5f83948591a5847826f8ee7a335e060a8a3664920970b967d7c82d36fd1c7d2`.

## 8) Schema-Integrität
`SCHEMA_INTEGRITY_ANALYSIS.json`: Base 67, lokal 78, upstream 68 Modelle; **0 verlorene Upstream-Modelle/Enums/Felder**. `MediaReservation` und `JobType.CLIPFORGE_RENDER` wiederhergestellt; Migrationen aus origin/main übernommen. Keine fachlich gültigen Tests entfernt.

## 9) Regression
(siehe `docs/testing/evidence/full-regression-20261213-content/results.json`)

Finale Regression nach Content-Reparatur: **180/180 Testdateien PASS**, 15 Batches, 0 FAIL/TIMEOUT (`docs/testing/evidence/full-regression-20261213-content/results.json`).
