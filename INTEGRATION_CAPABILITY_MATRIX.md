# Integration Capability Matrix (Post-K / Phase-L-Stand)

Datum: 2026-12-02 · Read-only · Keine Live-Calls, kein Publishing, kein
Deployment, kein Paid-Provider. `EXTERNAL_BLOCKED` bedeutet: Codepfad vorhanden,
aber ohne echte, autorisierte Zugangsdaten nicht als funktionsfähig zu bewerten.
Testzahlen sind deklarierte Fälle aus den Testdateien; Laufstatus ist
`NOT_VERIFIED` in diesem Audit (letzter dokumentierter Playwright-Lauf:
`test-results/.last-run.json` = `passed`).

## 1. Matrix

| Integration / Fähigkeit | Klasse | Codepfad (Beleg) | Tests | Live-Status / Lücke |
|---|---|---|---|---|
| Google/YouTube OAuth (State, HMAC-Cookie, PKCE-Flag, One-Time-Consume) | IMPL (lokal) / EXT | `api-integration-center/service.ts:41-107,676-813`; `catalog.ts:79-150`; `index.ts:4326-4378` | `api-integrations-oauth.test.ts` 8 | Keine Google-App-Freigabe; Cookie-HMAC teilt `SESSION_JWT_SECRET`; Decrypt-Fehler → `OAUTH_CLIENT_ID_REQUIRED` maskiert. |
| YouTube Data API (Suche/Trending/Creators) | IMPL (Adapter) / EXT | `src/youtube.ts:10-118`, `index.ts:2368-2411` | `youtube.test.ts` 4 | Ohne `YOUTUBE_API_KEY` fail-closed; dritter Discovery-Pfad neben OAuth und MCP. |
| YouTube Analytics | PART / EXT | `src/provider-analytics.ts:22-182`, `catalog.ts:116-150` | `phase-h-provider-analytics.test.ts` 5 | Nur Request-/Response-Parser; Metriken ≠ Revenue. |
| TikTok Developer API (OAuth, Identity, Refresh, Revoke) | IMPL (Code) / EXT | `catalog.ts:151-185`, `adapters.ts:165-181`, `social-account-binding.ts:8-44`, `service.ts:923-955` | `social-account-identity.test.ts` 2, OAuth-Test 1 | Keine Developer-App; Provider-Revocation bei Disconnect lokal (`providerRevoked:false`). |
| Instagram/Meta Graph (OAuth, Pages, Reels) | IMPL (Code) / EXT | `catalog.ts:189-222`, `social-account-binding.ts`, `publishing-adapters.ts:761-807` | `social-account-identity.test.ts` 2, `publishing-adapters.test.ts` 11 | Keine Meta-App; Probe nur `/me`, Professional-Check im Binding. |
| TikTok/Instagram/YouTube Publishing Adapter | IMPL / EXT | `publishing-adapters.ts:693-846`, `publishing.ts:83-113,1186-1192` | `publishing-adapters.test.ts` 11 (Injected Fetch) | `PUBLISHING_LIVE_ADAPTERS=1` + echte Tokens erforderlich; nicht belegt. |
| Multi-Account-Onboarding | IMPL (Struktur) / EXT | `schema.prisma:453-470,1168-1185`, `src/publishing.ts:858-932`, `index.ts:2044-2103`, `public/app.js:1333-1354` | `publishing-account-credentials.test.ts` 1, `publishing-adapters.test.ts` 11 | Kein Wizard, keine echten Konten; `accountCredentialStatus().identityVerified` hart `false`. |
| Identity-Binding pro Account | IMPL (logisch) / EXT | `src/youtube-account-binding.ts`, `youtube-account-identity.ts`, `social-account-binding.ts` (Optimistic Lock) | `youtube-account-identity.test.ts` 2, `social-account-identity.test.ts` 2 | Echte API-Logik im Code, nie gegen Live ausgeführt. |
| Credential Store (AES-256-GCM, AAD, Fail-Closed) | IMPL | `api-integration-center/crypto.ts:12-118`, `publishing-account-credentials.ts`, `rotation.ts` | `api-integrations-redaction.test.ts` 4, `credential-key-transition.test.ts` 1, `credential-rotation-db.test.ts` 1 | Unkeyed HMAC-Hint; Rotation nur CLI, kein HTTP/Schedule; Decrypt-Fehler maskiert. |
| Token-Refresh + Lease + Backoff | IMPL / PART (Opt-in) | `service.ts:611-641,845-900`, `account-refresh-scheduler.ts:12-46`, `account-refresh-backoff.ts` | `account-refresh-scheduler.test.ts` 3, `account-refresh-backoff.test.ts` 1 | `ACCOUNT_REFRESH_ENABLED=1` + externes Cron-Skript; nicht in `engine.ts`-Tick verdrahtet. |
| Token-Revocation | IMPL (lokal) / EXT | `service.ts:902-955`, `disconnectAccountCredential` | `api-integrations-oauth.test.ts` 8 | Provider-Seite ohne Live-Call nicht widerrufen; korrekt gekennzeichnet. |
| MCP-Connector + API Anything | PART / EXT | `src/mcp-client.ts:53-205` (stdio JSON-RPC), `mcp-registry.ts` (1 Connector `youtube_search`), `src/discovery.ts:88-406`, `pilots/api-anything/server.mjs` | `mcp-*.test.ts` (8 Dateien), `discovery-*.test.ts` 9 | `DISCOVERY_MCP_SERVER` fehlt → `connectivity:'UNVERIFIED'`; Pilot = Tier-1-Scrape, `cursor` bewusst No-op; kein Live-Nachweis. |
| MCP-Sandbox/Fences | IMPL (lokal) / PART | `mcp-child-env.ts`, `mcp-filesystem-sandbox.ts`, `mcp-resource-limits.ts`, `mcp-network-policy.ts`, `mcp-cgroup-limits.ts:13-40`, `mcp-agent-policy.ts` | je 1–3 Fälle in `mcp-*.test.ts` | Opt-in; `systemd-run`-argv enthält volle Env (Prozesslist-Leak). |
| Browser-Integration (Sessions, Tabs, Read/Click/Type, Screenshot) | IMPL (lokal) / EXT | `src/browser-gateway.ts:51-716`, `index.ts:3729-4110` | `browser-gateway.test.ts` 5, `browser-ssrf-hardening.test.ts` 3 | Sessions nur `Map` im Prozess → Verlust bei Restart; Chromium live blockiert. |
| Browser-Runtime-Hosts | PART / EXT | `browser-runtime-host/server.mjs:43-186` (Playwright), `cdp-server.mjs:30-45` (CDP) | keine direkten; E2E braucht live Host | `/download` in **beiden** Hosts No-op (`size:0`, keine Bytes). |
| MECE | IMPL (Audit/Control) | `.mece-control/server.mjs:204-226` (Token), `:302-423` (MCP), `:1077-1357` (Routen) | `mece-runtime.test.ts` 2, `e2e/mece.spec.ts` 9, Browsercheck 30/30 | Kein zweites Runtime/DB; `shutdown()` nutzt `process.kill(-pid)` entgegen eigenem Kommentar; `.mece/*.md` teilweise veraltet. |
| Kontogebundenes Publishing (Approval + Checksum + Target + Account) | IMPL (lokal) / EXT | `src/publishing.ts:132-193,641-816,962-1742`, `index.ts:1908-2172` | `publishing.test.ts` 7, `phase-h-*.test.ts` | Kein automatischer Background-Publisher (manuell `/process`); unbekannte Ergebnisse nicht auto-retried. |
| Human Approval Chain | IMPL (API) / PART (UI) | `index.ts:1122-1211,1970-2042`, `publishing.ts:547-615` | `publishing.test.ts` 7, `jobs-approval-regression.test.ts` 1 | `/api/approvals/:id/decide` nur Membership, kein Operator-Gate; **kein Approve/Reject-Button** im Frontend (nur Revoke). |
| Upload-Formate Shorts/Reels | IMPL (Code) / EXT | `publishing-adapters.ts::PLATFORM_FORMATS` | `publishing-adapters.test.ts` 11 | YouTube entscheidet Shorts selbst; `#shorts` nur Metadata. |
| Unbekannte Upload-Ergebnisse | IMPL (fail-closed) | `publishing.ts:1583-1594` | `publishing.test.ts` 7 | Kein blindes Retry; manuelle Reconciliation. |
| Affiliate-Webhooks | IMPL / EXT | `src/affiliate-webhook.ts`, `index.ts:708-759` (HMAC, 256 KB Cap) | `affiliate.test.ts` 4 (State Machine) | Kein Secret konfiguriert → 503; keine echten Provider-Payloads. |
| Provider-Analytics | PART / EXT | `src/provider-analytics.ts`, `analytics-sources.ts`, `index.ts:761-786` | `phase-h-provider-analytics.test.ts` 5, `analytics-sources.test.ts` 5 | Metriken ≠ Einnahmen; `NOT_CONFIGURED` ohne Tokens. |
| Affiliate-Links/Klicks/Conversions/Payouts | IMPL (lokal) / EXT | `src/affiliate.ts:13-442`, `AffiliateLink/Click/Conversion`, `index.ts:854-972` | `affiliate.test.ts` 4, `analytics.test.ts` 2 | Provisionen nur aus importierten Zeilen; `null` bleibt `—`; keine Netzwerk-Adapter (`catalog.ts:311-329`). |
| Legacy Integrationen (Yaps/Klap/OpusClip/ClippingMini) | MISS (live) / IMPL (Status) | `src/integrations.ts:13-33` (`liveAdapter` fehlt), `index.ts:319-353`, `catalog.ts:356-426` | `integrations.test.ts` 3 | Nur `NOT_CONFIGURED|CREDENTIALS_ONLY`; doppelte Oberfläche zum API Integration Center. |
| Ollama Cloud (AI-Provider) | IMPL (Code) / EXT / PART (Free-only) | `src/ai/provider.ts:37,46-56`, `src/ollama.ts:14-24`, `scripts/free-models.json` | `k7-free-only.test.ts` 8, `ollama-security.test.ts` 8 | Katalog: „Ollama Cloud is a paid service"; 402 = keine Credits; Free-Allowlist nicht im Gateway. |
| API Anything (Firecrawl, AutoClip, Awesome-Selfhosted) | MISS | Nur Roadmap/PR #80; null Treffer in `src/lib/prisma/public/tests` | — | Nicht installiert/evaluiert. |
| Amazon KDP | MISS | Kein `kdp|kindle|amazon`-Symbol im Code | — | Nur Roadmap R; keine ToS-/API-Prüfung. |
| Deployment/Hosting | EXT / APPROVAL_PENDING | Keine Deployment-Credentials; Branch-Schutz `main` nicht konfiguriert | — | Kein Push/Merge/Deploy freigegeben. |

## 2. Doppelimplementierungen und parallele Pfade

1. **Scheduler:** `/api/scheduler/run`, `/api/jobs/scheduler/run`,
   `/api/engine/tick` → identischer `engineTickHandler` (`src/index.ts:2476,
   2483,2498`); plus sieben `runSchedulerOnce`-Aliase (`src/jobs.ts:829-855`).
   Kein zweiter aktiver Scheduler, aber Konsolidierungsbedarf.
2. **Controller-Skripte:** `controller-core.mjs` + `autonomous-controller.mjs` +
   alte `*.sh`. Alle gestoppt; in Q.5 auf einen Node-Controller reduzieren.
3. **Zwei Credential-Speicher/Resolver:** `ApiCredential` vs
   `PublishingAccountCredential`; drei Resolver-Schichten
   (`publishing-account-credentials.ts`, `account-publishing-credentials.ts`,
   `service.ts:306-346`). Gemeinsame Primitive, getrennte Daten behalten.
4. **Zwei AI-HTTP-Pfade:** `src/ai/provider.ts` und `src/ollama.ts` mit zwei
   Tagesbudgets; K.7-Test sieht nur den `AIProvider`.
5. **Drei Discovery-Pfade:** YouTube-API-Key (`src/youtube.ts`), OAuth-Probe,
   MCP `youtube_search`; nur letzterer read-only/policy-gesteuert, keiner live.
6. **Zwei Browser-Hosts:** Playwright und CDP, beide mit No-op-`/download`.
7. **MECE/Control:** `.mece-control/server.mjs` und `/api/control/status`
   liefern beide Controller-Status; MECE ist Betrachter, keine zweite App-DB.
8. **Analytics:** `/api/analytics/summary` (alle Snapshots summiert) vs
   `/api/analytics/sources` (truth-first `NO_ROWS`/`NOT_CONFIGURED`);
   `revenueFeedback` vs `summarizeAffiliateRevenue`.

## 3. Nicht-funktionsfähige / irreführende Elemente

- **Clipping Studio (verifiziert):** `public/app.js:811` sendet
  `{basename,file}` statt `{name,contentBase64}`; `:822` sendet `{name,language}`
  statt `clips[]`+`sourceName`; `:798-805` liest `result` statt `payload.result`.
  `tests/frontend-controls.test.ts:341-389` mockt die falschen Verträge.
- **Phase G:** `rightsStatus:"AUTHORIZED"` (`public/app.js:1275,1277`) ohne
  echten Rechtenachweis; `highlights: []` (`:1272`) → leeres Ranking.
- **Fallback-Nullen:** Overview/Analytics/AI-Budget/Engine-Zähler zeigen `0`,
  wo `—` korrekt wäre (`public/app.js:453-455,644-645,718,736`).
- **Unbedingt-Claim:** „Frontend connected to backend API" (`:457`) auch bei
  fehlgeschlagenem `/api/system/status`.
- **Legacy-Text:** `:763-764` behauptet „No live adapter connected", obwohl
  der Katalog `liveAdapter:true` meldet.
- **MECE-Publishing:** Kalender zeigt Freigaben, erlaubt aber nur Revoke.
- **Browser `/download`:** no-op ohne Bytes; `EXTERNAL_LIVE_VERIFIED`-Tag im
  UI praktisch unreachable, weil Backend `externalLiveVerified:false`
  hart setzt (`src/index.ts:2179`) — das ist konservativ und ehrlich.
- **Agent-Task-Run:** bewusst absent (`POST /api/agent-tasks/:id/run` → 501).
- Keine echten Konten/Tokens/Quoten → alle Live-Fähigkeiten bleiben EXT oder
  `NOT_VERIFIED`; lokale Tests sind keine Live-Nachweise.

## 4. Security-Bewertung der Integrationen

- **Positiv:** Workspace-Bindung/RLS; AES-GCM mit AAD; Session-Cookie;
  State-Cookie-HMAC; Einmal-State; Refresh-Leases; IP-Pinning/SSRF-Prüfung;
  Redaction in Logs/Audit/API; MCP-Prozess-Isolation; Approval-Fence mit
  Checksum/Target/Account; Audit sensibler Aktionen.
- **Residual:** beliebiger Pfad in `/api/quality/evaluate`; `/api/approvals/:id/decide`
  ohne Operator-Rolle; OAuth-Cookie nutzt `SESSION_JWT_SECRET`; Decrypt-
  Fehler maskiert; unkeyed Credential-Fingerprint; Browser-Sessions nur im
  Prozess; MECE `process.kill(-pid)`; Frontend-OAuth-Redirect ohne
  Host-Allowlist (`public/app.js:1326-1329`); `portalUrl`/Screenshot ohne
  Schema-Prüfung; kein CSP/CSRF-Token im Frontend; kein Four-Eyes;
  kein Branch-Schutz; keine Live-Revocation-Prüfung.
- Keine externen Exploit-Tests, keine Live-Calls, keine Zugangsdaten verwendet.

## 5. Gate für die Freigabe

Eine Integration darf erst dann von `IMPLEMENTED (lokal)` auf
`EXTERNAL_LIVE_VERIFIED` gehoben werden, wenn mit echten, autorisierten
Zugangsdaten in einer isolierten Testumgebung nachgewiesen sind: Kontenidentität,
Scopes, Refresh/Revoke, Idempotenz, Audit, Checksum-/Approval-Bindung, kein
Dublettenupload, korrekte Fehlerbehandlung, Workspace-Isolation und
Rücknahme. Bis dahin gilt die Matrix oben. STOP bleibt aktiv; Controller und
Supervisor bleiben gestoppt; kein Deployment, kein Publishing, keine
kostenpflichtigen Provider.

## Ergänzung 2026-12-08 — Task & Action Layer (statische Einordnung)

| Fähigkeit | Status | Bestand / Lücke |
|---|---|---|
| Queue, Retry, Lease, DAG, Approval | IMPLEMENTED / NOT_RUNTIME_VERIFIED | src/jobs.ts, src/orchestration.ts, src/workflows.ts; wiederverwenden |
| Gemeinsame Task-/Action-Projektion | PLANNED | P1; bestehende Modelle abbilden, keine zweite Engine |
| Automatische Aufgabenzerlegung | PARTIAL / NOT_RUNTIME_VERIFIED | bestehender deterministischer Planner; validierte Pläne und Evidenz ausbauen |
| Exception-to-Action | PARTIAL / NOT_RUNTIME_VERIFIED | src/incident-monitor.ts, src/improvement-engine.ts, src/improvement-review.ts; P2 durchgängige Kette |
| Kampagnenvorlagen | PLANNED | P2; vorhandene Campaign-/Workflow-Modelle nutzen |
| Owner Cockpit | LOCAL_REPORTED / NOT_VERIFIED | P0; aktuelle Abnahme offen |
| ClickUp | PLANNED / OPTIONAL | P3; kein nachgewiesener Adapter, Live-Zugang nicht verifiziert |

Kanonische Abnahme: MASTER_ROADMAP_POST_K.md. Keine neuen Laufzeit- oder Live-Testnachweise.

## Audit Reconciliation 2026-12-12
- Lokaler Audit: `docs/audit/FULL_SYSTEM_AUDIT_2026-12-12/`.
- Diese Matrix bleibt als Capability-Planungsstand erhalten; aktuelle Runtime-Verifikation ist für Remotion/Agnes/ClipForge/Playwright teilweise offen (siehe Audit-Reports 06-09).
- Neu belegt: Remotion 16/16 Targettests PASS; Typecheck-Regression in `src/remotion-adapters.ts` (priority) blockiert aktuellen lokalen Gate.
