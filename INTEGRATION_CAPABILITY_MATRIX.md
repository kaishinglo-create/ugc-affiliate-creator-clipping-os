# Integration Capability Matrix (Post-K)

Datum: 2026-11-30 · Read-only · Keine Live-Calls, kein Publishing, kein
Deployment. `EXTERNAL_BLOCKED` bedeutet: Codepfad vorhanden, aber ohne echte
Zugangsdaten/Freigabe nicht als funktionsfähig zu bewerten.

## 1. Matrix

| Integration / Fähigkeit | Klasse | Codepfad (Beleg) | Tests | Live-Status / Lücke |
|---|---|---|---|---|
| Google/YouTube OAuth (State, CSRF, PKCE, Hash, Cookie) | IMPLEMENTED (lokal) / EXTERNAL_BLOCKED (live) | `src/api-integration-center/service.ts::startOAuth/completeOAuth/readOAuthCookie`; `catalog.ts:79,116` | `tests/api-integrations-oauth.test.ts`, `tests/youtube-account-identity.test.ts` | Keine Google-OAuth-App-Freigabe; kein echter Code-Exchange. |
| YouTube Data API (Suche/Trending/Creators/Keywords) | IMPLEMENTED (Adapter) / EXTERNAL_BLOCKED | `src/youtube.ts::youtubeSearch/youtubeTrending/youtubeCreators/youtubeKeywords`, `YOUTUBE_API_KEY_ENV` | `tests/youtube.test.ts` (fail-closed ohne Key) | `YOUTUBE_API_KEY` fehlt; `NOT_CONFIGURED`, keine Live-Daten. |
| YouTube Analytics | PARTIAL / EXTERNAL_BLOCKED | `src/provider-analytics.ts`, `catalog.ts:116` | `tests/analytics*.test.ts`, `tests/phase-h-provider-analytics.test.ts` | Nur Request-/Response-Parser; keine echten Metriken. |
| TikTok Developer API (OAuth, Identity, Refresh, Revoke) | PARTIAL / EXTERNAL_BLOCKED | `catalog.ts:152`, `src/social-account-binding.ts::verifySocialIdentity`, `service.ts::refreshPublishingAccount/revokePublishingAccount` | `tests/social-account-identity.test.ts`, `tests/cross-platform.test.ts` | Keine TikTok-Developer-App; `open.tiktokapis.com` nur im Code. |
| Instagram/Meta Graph (OAuth, Pages → Business Account, Reels) | PARTIAL / EXTERNAL_BLOCKED | `catalog.ts:189`, `social-account-binding.ts` (Me/Accounts), `publishing-adapters.ts::PLATFORM_FORMATS.instagram` | `tests/social-account-identity.test.ts`, `tests/publishing-adapters.test.ts` | Keine Meta-App-Freigabe; `NOT_CONFIGURED`. |
| Multi-Account-Onboarding | PARTIAL / EXTERNAL_BLOCKED | `prisma/schema.prisma::PublishingAccount/PushingAccountCredential`, `unique([workspaceId,platform,accountKey])`, `/api/publishing/accounts` | `tests/account-publishing-credentials.test.ts`, `tests/publishing-account-credentials.test.ts` | Pro-Account-Speicher statt einem Slot pro Provider; aber kein geführter Wizard und keine echten Konten. |
| Identity-Binding pro Account (YouTube channelId, TikTok open_id, IG professional id) | IMPLEMENTED (logisch) / EXTERNAL_BLOCKED | `src/youtube-account-binding.ts`, `src/youtube-account-identity.ts`, `src/social-account-binding.ts::bindSocialAccountToken` (Optimistic Lock auf `updatedAt`) | `tests/youtube-account-identity.test.ts`, `tests/social-account-identity.test.ts` | Echte API-Validierung im Code, nie gegen Live ausgeführt. |
| Credential Store (AES-256-GCM, AAD, IV/Tag, fail-closed) | IMPLEMENTED | `src/api-integration-center/crypto.ts`, `publishing-account-credentials.ts` | `tests/api-integrations-*.test.ts`, `tests/credential-rotation-db.test.ts`, `tests/credential-key-transition.test.ts` | Fingerprint unkeyed SHA-256 (Residualrisiko Offline-Guessing); Key-Dateirechte in K.2 gehärtet. |
| Token-Refresh + Scheduler + Backoff + Lease | IMPLEMENTED (lokal) / EXTERNAL_BLOCKED (live) | `service.ts::refreshConnection/refreshPublishingAccount`; `src/account-refresh-scheduler.ts`, `account-refresh-backoff.ts`; `PublishingAccountCredential.refreshLease*` | `tests/account-refresh-*.test.ts`, `tests/publishing-token-strategy.test.ts` | `ACCOUNT_REFRESH_ENABLED=1` erforderlich; STOP aktiv; keine echten Tokens. |
| Token-Revocation | IMPLEMENTED (lokal) / EXTERNAL_BLOCKED | `service.ts::revokeYouTubeAccount/revokePublishingAccount`; `publishing-account-credentials.ts::disconnectAccountCredential` | `tests/api-integrations-oauth.test.ts`, `tests/publishing-account-credentials.test.ts` | Provider-Revocation hängt von Live-Response ab; lokales Disconnect immer möglich und korrekt gekennzeichnet. |
| MCP-Connector + API Anything | PARTIAL / EXTERNAL_BLOCKED | `src/mcp-registry.ts` (1 Connector `youtube_search`, `readOnly`, `dailyLimit:10`), `src/mcp-client.ts` (JSON-RPC stdio), `mcp-management.ts` | `tests/mcp-*.test.ts` (8 Dateien) | `DISCOVERY_MCP_SERVER` nicht gesetzt; `connectivity:"UNVERIFIED"`, `configured:false`. |
| MCP-Sandbox/Fences | IMPLEMENTED (lokal) | `mcp-child-env.ts`, `mcp-filesystem-sandbox.ts`, `mcp-resource-limits.ts`, `mcp-network-policy`, `mcp-cgroup-limits.ts`, `mcp-agent-policy.ts` | `tests/mcp-child-env.test.ts`, `mcp-filesystem-sandbox.test.ts`, `mcp-resource-limits.test.ts`, `mcp-network-policy.test.ts`, `mcp-cgroup-limits.test.ts`, `mcp-agent-policy.test.ts` | cgroup-Profil ist opt-in und PR #100 (Draft/open). Kein realer Provider-Server. |
| Browser-Integration (Sessions, Tabs, Read/Click/Type, Screenshot, Download) | IMPLEMENTED (lokal) | `src/browser-gateway.ts`, `browser-runtime-host/*`, `/api/browser/*` | `tests/browser-gateway.test.ts`, `tests/browser-ssrf-hardening.test.ts`, `tests/e2e/*` | Browser-Dienst :3200 ohne Auth erreichbar (401 auf `/health`), Controller gestoppt. Keine echten Plattform-Logins. |
| Browser Control/Takeover/Owner | IMPLEMENTED | `BrowserGateway.createSession` (ownerUserId), `requestControl/approveControl/releaseControl/takeover`, Audit | `tests/browser-gateway.test.ts` | Human darf immer übernehmen; Agent braucht Freigabe. |
| MECE | IMPLEMENTED (Audit-/Control-Ebene) | `.mece-control/server.mjs`, `scripts/phase-g-mece-browsercheck.mjs`, `tests/mece-runtime.test.ts`, `.mece/*` | `verify:mece-browser` 30/30 (dokumentiert) | Kein zweites Runtime/Dashboard-DB; liest dieselben Dienste. |
| Kontogebundenes Publishing (Approval + Checksum + Target + Account) | IMPLEMENTED (Lokal) / EXTERNAL_BLOCKED (Live) | `src/publishing.ts`, `src/publishing-adapters.ts::executeLivePublishing`, `/api/publishing/jobs/*`, `/api/approvals/*` | `tests/publishing*.test.ts`, `tests/phase-h-*.test.ts` | `PUBLISHING_LIVE_ADAPTERS` Opt-in; ohne Credentials `NOT_CONFIGURED`; keine Fake-Uploads. |
| Upload-Formate YouTube Shorts / TikTok / IG Reels | IMPLEMENTED im Code / EXTERNAL_BLOCKED | `PLATFORM_FORMATS` (`youtube/tiktok: standard,shorts`, `instagram: standard,reels`); `executeLivePublishing` | `tests/publishing-adapters.test.ts` | YouTube entscheidet Shorts selbst; `#shorts` nur Metadata, keine Bestätigung. |
| Unbekannte Upload-Ergebnisse | IMPLEMENTED (Fail-closed) | `publishing-adapters.ts` `PLATFORM_TEMPORARY_ERROR`/`PLATFORM_VALIDATION_ERROR`, `publishing.ts` „unknown outcome non-retryable, manual reconciliation" | `tests/publishing*.test.ts` | Kein blindes Retry, keine Erfolgsbehauptung. |
| Affiliate-Netzwerk-Webhooks | PARTIAL / EXTERNAL_BLOCKED | `src/affiliate-webhook.ts` (Raw-Body-Signatur, Workspace/Provider-Bindung), `/api/affiliate/webhooks/:provider` | `tests/affiliate.test.ts` | Kein echtes Netzwerk-Signaturschema; lokale HMAC-Prüfung mit konfiguriertem Secret. |
| Provider-Analytics (YouTube/TikTok/Instagram) | PARTIAL / EXTERNAL_BLOCKED | `src/provider-analytics.ts`, `src/analytics-sources.ts`, `/api/analytics/sources`, `/api/publishing/provider-analytics` | `tests/analytics-sources.test.ts`, `tests/phase-h-provider-analytics.test.ts` | Performance ≠ Revenue; `NOT_CONFIGURED` ohne Tokens. |
| Affiliate-Links/Klicks/Conversions/Payouts | IMPLEMENTED (lokal) / EXTERNAL_BLOCKED (Netzwerk) | `src/affiliate.ts`, `AffiliateLink/Click/Conversion`, `/api/affiliate/*`, `formatCents(null)="—"` | `tests/affiliate.test.ts`, `tests/analytics.test.ts` | Provisionen nur aus echten importierten Zeilen; `null` bleibt `null`. |
| Ollama Cloud (einziger AI-Provider) | IMPLEMENTED (lokal) / NOT_MEASURED (Quoten) | `src/ai/provider.ts::OllamaCloudProvider`, `gateway.ts::dailyRequestLimit`, `scripts/free-models.json` | `tests/k7-free-only.test.ts`, `tests/ai-gateway.test.ts`, `tests/ollama-security.test.ts` | 402 = keine Credits; kein Paid-Fallback; Quoten nicht gemessen. |
| API Anything (Firecrawl, AutoClip, Awesome-Selfhosted) | MISSING | Kein Code/Config/Test; nur `MASTER_ROADMAP.md` „External tool candidates" | — | Nicht installiert oder evaluiert. |
| Amazon KDP | MISSING | Kein `kdp`/`kindle`/`amazon`-Symbol in src/lib/prisma/public/tests | — | Nur Roadmap R.0–R.16; keine API-/ToS-Prüfung, kein Upload-Pfad. |
| Deployment/Hosting | EXTERNAL_BLOCKED | Keine Deployment-Credentials, kein Branch-Schutz | — | Kein Push/Merge/Deploy erlaubt. |

## 2. Doppelimplementierungen und parallele Pfade

1. **Scheduler-Aliase:** `/api/scheduler/run`, `/api/jobs/scheduler/run`,
   `/api/engine/tick` → identischer `engineTickHandler` in `src/index.ts`.
   Kein zweiter Hintergrundscheduler. Empfehlung: einen kanonischen Endpunkt
   behalten, Aliase in L.0 entfernen und Tests umstellen.
2. **Controller-Skripte:** `controller-core.mjs` + `autonomous-controller.mjs`
   + `autonomous-controller.sh`/`controller-supervisor.sh`/
   `controller-watchdog*.sh`. Alle nicht laufend; in Q.5 auf einen
   Node-Controller reduzieren.
3. **Zwei Credential-Speicher:** `ApiCredential` (Provider-Level) und
   `PublishingAccountCredential` (Account-Level). Beide sind RLS-geschützt
   und AES-256-GCM, aber Rotation/Revocation/Status sind getrennt
   implementiert. In L.0/M.0 auf gemeinsame Krypto-/Revoke-Primitiven
   heben, ohne die Account-Trennung aufzugeben.
4. **MECE/Control:** `.mece-control/server.mjs` und `src/index.ts`
   `/api/control/status` liefern beide Controller-Status; MECE ist ein
   Betrachter/Steuerclient, keine zweite App-Logik. Kein Datenbank-Duplikat.
5. **Discovery:** YouTube-Adapter (`src/youtube.ts`) und MCP-Connector
   (`api_anything/youtube_search`) liefern beide Suchergebnisse. Der MCP-Pfad
   ist read-only, policy-gesteuert und nicht konfiguriert; keine parallele
   aktive Pipeline.

## 3. Nicht-funktionsfähige / irreführende Elemente

- `public/app.js` Phase-G-Aktionen setzen `rightsStatus:"AUTHORIZED"` ohne
  Nachweis; UI zeigt zwar „operator assertion", sendet den Wert aber dennoch.
- `phaseg-auto-clips` und `phaseg-pipeline` übergeben `highlights: []`;
  `autoRankClips` wird in diesem Pfad nicht mit echten Eingaben versorgt.
- Mehrere UI-Lader (`loadAgentsData`, `loadAnalyticsData`, weitere) machen aus
  Fehlern leere Listen; „keine Daten" und „Request fehlgeschlagen" sind
  nicht unterscheidbar.
- Providerkarten zeigen `not implemented`, wo kein Live-Adapter existiert;
  das ist korrekt, aber global nicht als Systemzustand sichtbar.
- `api-integrations/catalog.ts` affiliate_networks:
  `ADAPTER_NOT_IMPLEMENTED` ist korrekt gekennzeichnet, kein Fake-Erfolg.
- Keine echten Konten/Tokens/Quoten → alle Live-Fähigkeiten bleiben
  `EXTERNAL_BLOCKED` oder `NOT_VERIFIED`; die lokalen Tests dürfen nicht als
  Live-Nachweis zitiert werden.

## 4. Security-Bewertung der Integrationen

- Positiv: Workspace-Bindung an fast allen Routen, RLS, Server-side Secrets,
  AES-GCM mit AAD, PKCE/State-Hash/Cookie-Bindung, Refresh-Leases,
  IP-Pinning/SSRF-Schutz beim Mediendownload, MCP-Prozess-Isolation,
  Sandbox-/Netzwerk-Policies, Audit für alle sensiblen Aktionen.
- Residual: kein Four-Eyes-Approval; unkeyed Credential-Fingerprint;
  DNS-Rebinding/Symlink-Realpath nicht vollständig gehärtet; Browser-Dienst
  :3200 ohne Auth; MECE/Control-Status ohne eigene Absicherung im
  Auditpfad; keine Branch-Schutzregel; keine echte
  Plattform-Webhook-Signatur; keine Live-Revocation-Verifikation.
- Keine externen Exploit-Tests, keine Live-Calls, keine Zugangsdaten
  verwendet.

## 5. Gate für die Freigabe

Eine Integration darf erst dann von `IMPLEMENTED (lokal)` auf
`EXTERNAL_LIVE_VERIFIED` gehoben werden, wenn mit echten, autorisierten
Zugangsdaten in einer isolierten Testumgebung nachgewiesen wurde:
Identität des Kontos, scopes, Refresh/Revoke, Idempotency, Audit,
Checksum-/Approval-Bindung, kein Dublettenupload, korrekte
Fehlerbehandlung und Workspace-Isolation. Bis dahin gilt die Matrix oben.
