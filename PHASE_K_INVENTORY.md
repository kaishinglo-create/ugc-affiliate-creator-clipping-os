# K.1 — Erstinventar (Teilprüfung)
Basis 322f3b824f3d7fc9e89606af3d0230981aeffe35. Lesende Prüfung des GitHub-Baums und ausgewählter Quellen; keine lokale Laufzeitprüfung.

| Bereich | Fundstellen | Bewertung |
|---|---|---|
| Auth/Workspace | src/index.ts; tests/auth.test.ts; tests/workspace-isolation.test.ts | Routen vorhanden; Testdateien vorhanden |
| Affiliate | src/affiliate.ts; src/affiliate-webhook.ts; src/index.ts | Link-, Conversion-, Attribution-, Payout-Routen vorhanden; Live-Netzwerk nicht bestätigt |
| Creator Revenue | src/provider-analytics.ts; src/analytics-sources.ts; src/index.ts | Analytics- und Creator-Routen vorhanden; vollständiger Revenue-Lifecycle ungeprüft |
| Clipping | src/video/clipping.ts; src/video/subtitles.ts; src/phase-g-pipeline.ts | Module und Tests vorhanden; aktueller Medienlauf ungeprüft |
| Account-Onboarding | src/api-integration-center/catalog.ts, service.ts, crypto.ts; tests/api-integrations-oauth.test.ts; tests/e2e/api-integrations.spec.ts | OAuth-Katalog mit Google/YouTube, TikTok, Meta; tatsächliche Token-Lifecycle- und UI-Prüfung offen |
| MCP | src/mcp-client.ts; tests/discovery-mcp-schedules.test.ts | Dateien vorhanden; Transport und Berechtigungen ungeprüft |
| Coding-Agent | src/coding-agent.ts; src/sandbox-policy.ts | Opt-in Worktree und Test-/Review-Funktionen sichtbar; OS-Isolation und autonomer Ablauf nicht nachgewiesen |
| Operations | src/phase-j-capacity.ts; src/phase-j-history.ts; src/recovery-engine.ts | Phase-J-CI-Nachweise vorhanden; reale Betriebsabnahme offen |
| UI | public/app.js; public/index.html; public/styles.css | SPA vorhanden; vollständiger Tab-/Button-Audit offen |

## Nächste Prüfung
OAuth service und crypto, Prisma-Modelle, API-Routen, UI-Handler und MCP-Transport einzeln abgleichen. Danach pro Geschäftsbereich Datenfluss und Fehlerpfade prüfen. Testdatei-Existenz ist kein Testnachweis. Keine Vollständigkeitsquote aus Dateinamen ableiten.
