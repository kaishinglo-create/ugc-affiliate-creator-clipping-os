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


## Vertiefung: OAuth, Credential Store und MCP

Quellen: src/api-integration-center/service.ts, crypto.ts, src/mcp-client.ts.
- OAuth: zufälliger State, SHA-256-State-Hash, signiertes Cookie, Workspace-Bindung, PKCE sofern Provider konfiguriert, einmalige State-Nutzung und Token-Exchange im Code sichtbar. Refresh und verschlüsselte Persistenz vorhanden. Providerseitiger Widerruf nicht nachgewiesen; lokale Disconnect-Funktion vorhanden.
- Credential Store: AES-256-GCM, 12-Byte-IV, Workspace/Provider als AAD, fehlender Schlüssel und Manipulation fail-closed. Schlüsseldateirechte und Rotation noch prüfen; unkeyed SHA-256-Fingerprint des Payloads als potenzielles Offline-Guessing-Risiko bewerten.
- MCP: echter stdio JSON-RPC-Transport mit initialize, tools/list, tools/call und Request-Timeout. Risiken: optionales env erbt standardmäßig Elternumgebung; fehlgeschlagener initialize-Handshake ohne explizites Cleanup; stderr und RPC-Fehlertexte können sensible Daten transportieren; readline ohne sichtbare Zeilenlängenbegrenzung. Aufrufstellen und tatsächliche Exposition noch prüfen.
- Keine externen Konten verbunden, keine Token gelesen, keine Live-Calls ausgeführt. Befunde sind statisch, keine Exploit- oder Live-Verifikation.

K.2-Kandidaten: MCP-Prozesslebenszyklus, explizite minimale Umgebung, Fehlerredaktion, begrenzte Nachrichten; Credential-Key-Rotation und sichere Fingerprints; Disconnect-Semantik und OAuth-End-to-End.


## Vertiefung: Datenmodell, API und UI
Basis a13b5222dfb2cc4ffb56efbadd118f44ee83e0fa.
- Prisma ApiCredential und ApiConnection jeweils unique(workspaceId, providerKey): nur ein Credential-/Connection-Slot je Provider und Workspace. Publishing-Account-Formular mit accountKey existiert, aber kein Nachweis separater OAuth-Identitäten pro Publishing-Account. K.2 muss Account-Bindung und Migration prüfen.
- ApiIntegrationEvent und OAuthAuthorization sind workspacebezogen. Credential-Relation referenziert nur id; DB-seitige Cross-Workspace-Constraints und RLS-Migrationen gesondert prüfen.
- src/index.ts: Credentials, Test, Refresh, Toggle, Disconnect und OAuth-Start erfordern Operator-Rolle; Callback prüft Session und Cookie, vollständige Callback-Autorisierung separat prüfen.
- GET /api/api-integrations/departments und GET /api/api-integrations rufen direkt bzw. indirekt ensureApiIntegrationDepartment auf. Diese Funktion kann Department und AgentDefinition erzeugen. Damit sind lesende Routen mit Schreibwirkung vorhanden, ohne sichtbaren Operator-Gate. Korrektur: explizite autorisierte Seed-Route, GET rein lesend; Regressionstests.
- Disconnect löscht lokale Credentials und setzt Status zurück, kein externer Token-Revoke sichtbar; mögliche ENV-Fallbacks separat prüfen.
- public/app.js: Detail, Test, Refresh, Toggle, Disconnect, OAuth-Redirect und Credential-Save Handler vorhanden. Browserausführung nicht erfolgt. Publishing-Account-Formular separat vorhanden.
- Zusätzlich Phase-G-UI setzt rightsStatus: AUTHORIZED und source.mp4 als Fallback im Pipeline-Aufruf. Backend-Freigabe und tatsächliche Rechteprüfung untersuchen; keine ungeprüfte Rechtebestätigung als Standard.


## Vertiefung: Frontend und Fehlertransparenz
Basis bf4a50fc765dbbc0e1602be9132da3d809e0e598, public/app.js (1616 Zeilen).
- 15 registrierte Views (Overview, Product Radar, Creators, Campaigns, Script Studio, Clipping Studio, YouTube Intelligence, Phase G Studio, Content Factory, Publishing Calendar, Analytics & Revenue, Agent Control, Integrations, API Integration Center, Agent Browser). Frühere Schätzung 16 korrigiert.
- 59 eindeutige statische data-action-Literale; dynamische Button-Helper und Browserausführung nicht vollständig erfasst. Kein Beweis funktionierender Buttons allein durch statische Zuordnung.
- loadAgentsData: Fehler von incidents/recoveries/improvements/sandboxes werden zu leeren Listen; loadAnalyticsData analog bei content-posts/affiliate-links. Unbekannt muss von tatsächlich leer unterschieden werden. Auch null-Fallbacks auf klare Fehleranzeige prüfen.
- Phase G erklärt bereits im UI, dass AUTHORIZED eine Operator-Behauptung und kein Rechte-Nachweis ist. Trotzdem wird der Wert automatisch bei Release/Pipeline gesendet; explizite Bestätigung und Backend-Gates prüfen.
- Auto-Clip-Ranking sendet leere Highlights; UI benennt die Einschränkung. Keine echte automatische Ranking-Funktion in diesem konkreten UI-Pfad nachgewiesen.
- Provider-Karten markieren fehlende Live-Adapter als not implemented. Kein globaler Nachweis der Mock-Freiheit.
- Korrekturkandidaten: Fehlerzustände pro Datenquelle, Rechtebestätigung, echte Highlight-Eingabe, vollständige Browser-Aktionsmatrix und Workspace-Wechsel-Race-Tests.


## Geschäftsprozesse: statische Teilprüfung
Basis 19e525a97e029fa9cda1c75e0a425c5b7e94eebc.
- Affiliate: src/affiliate.ts enthält Attribution, Payout-Transitions, UTM und Provisionsberechnung. src/affiliate-webhook.ts prüft Signatur über Raw Body mit Workspace/Provider-Bindung. Reale Netzwerksignatur, Auszahlung und vollständige Discovery-to-Conversion-Kette nicht verifiziert.
- Clipping: src/phase-g-pipeline.ts enthält Queue und Ausführung, Highlights als Eingabe, Release-Qualitätsprüfung; Schema akzeptiert ausschließlich AUTHORIZED. Kein Nachweis tatsächlicher Rechte oder aktueller Medienausführung. UI sendet leere Highlights.
- Creator Revenue: src/provider-analytics.ts enthält Request-Builder/Parser für YouTube Analytics, TikTok Creator Info und Instagram Insights; fehlende Credentials ergeben NOT_CONFIGURED. Performance ist kein Nachweis monetärer Einnahmen; echte Revenue-Daten und Zuordnung pro Account offen.
- Publishing: src/publishing.ts bindet Freigabe an accountKey/Checksum/Parameter und prüft aktive Accounts. Live-Opt-in und Adapter vorhanden; separate OAuth-Identität pro accountKey nicht nachgewiesen. Vor Live-Freigabe muss Account-Zielbindung überprüft werden.
- src/content-production.ts enthält Profile, VTT, Thumbnail-Argumente und Copy-Vorschläge. Kein Nachweis generativer Videoerstellung oder durchgängiger Kampagnenautomatisierung.

## Konsolidierte Korrektur-Reihenfolge (Vorschlag)
1. Sicherheitsgrenzen: GET-Schreibwirkungen, explizite Medienrechte, MCP-Prozessumgebung/Fehler/Lifecycle.
2. Account-Identität, Credential-Bindung, Disconnect/Refresh und RLS.
3. UI-Fehlertransparenz, Highlight-Eingabe und Browser-Regressionsmatrix.
4. Isolierte E2E-Nachweise je Geschäftsbereich, danach externe Freigaben separat.
5. Dauerbetrieb, Restore, Quoten und Produktionsabnahme.

Statische Erstinventur dokumentiert; K.1 bleibt offen für vollständige Laufzeit-/Browserprüfung und detaillierte Datenfluss-/RLS-Prüfung. Keine Produktionsfreigabe.
