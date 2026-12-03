# TIKTOK_SANDBOX_COMPLETION_REPORT

**Projekt:** UGC Affiliate Creator Clipping OS
**Branch:** `feature/phase-l`, HEAD `1b50efa`
**Stand:** 3. Dezember 2026
**Berichtsumfang:** TikTok-Sandbox-Blocker, öffentliche Website, Quality Gates, verbleibende externe Blocker

---

## 1. Zusammenfassung

| Arbeitspaket | Ergebnis |
|---|---|
| TikTok Desktop Login (Loopback + S256-PKCE) | **Umgesetzt, getestet, live verifiziert** |
| Exakte TikTok-Callback-URI | **Bestätigt** (Codepfad + Live-Antwort) |
| Lokale Konfiguration `TIKTOK_OAUTH_MODE=desktop` | **Gesetzt** (`.env`, gitignored) |
| Sichere Eingabe der Sandbox-Credentials | **Vorhanden** — nicht doppelt implementiert |
| Öffentliche Website mit 8 Pflichtseiten | **Online, alle URLs HTTP 200** |
| Rechtstexte aus tatsächlicher Datenverarbeitung | **Erstellt**, offene Angaben als Blocker markiert |
| Kostenloses Hosting | **GitHub Pages**, HTTPS erzwungen |
| TikTok-Portal-Formularwerte | **Vollständig vorbereitet** (Abschnitt 9) |
| Quality Gates | **Graün** (Abschnitt 8) |
| Freigaben/Secrets erzeugt | **Keine** |

STOP und `PUBLISHING_LIVE_ADAPTERS=0` bleiben durchgehend aktiv.

---

## 2. Sicherheitsvorgaben — Einhaltung

| Vorgabe | Status | Nachweis |
|---|---|---|
| STOP bleibt aktiv | ✅ eingehalten | `docs/completion/controller/STOP` vorhanden, unverändert (mtime `2026-11-27 04:39`). Gate wird bei jedem Seiteneffekt neu geprüft: `src/engine.ts:275`, `src/jobs.ts:250/269/976/1000`, `src/discovery.ts:318`, `src/publishing.ts:1480`. |
| `PUBLISHING_LIVE_ADAPTERS=0` | ✅ eingehalten | In `.env` gesetzt, nicht verändert. |
| Kein öffentlich erreichbares lokales Backend | ✅ eingehalten | Port 3000 ausschließlich lokal bedient; kein Tunnel, `TRUST_PROXY=0`, `API_INTEGRATIONS_OAUTH_BASE_URL` unverändert unset. Die Website enthält den lokalen Link ausschließlich als ausdrücklich als lokal gekennzeichneten Button. |
| Keine kostenpflichtigen Dienste | ✅ eingehalten | GitHub Pages (kostenlos, öffentliches Repository), statische Seiten, keine bezahlten Dienste angelegt. |
| Keine Secrets in Git/Logs/Frontend | ✅ eingehalten | Secret-Scans über `website/`, den Diff und die Testergebnisse: **keine** Credential-Werte aus `.env`, ausschließlich Test-Fixture-Literale (`client-secret-d2` …). `.env` ist gitignored und nicht im Status. |
| Keine öffentlichen TikTok-Posts | ✅ eingehalten | Live-Publishing abgeschaltet; im Berichtszeitraum wurde kein Beitrag erzeugt. |
| Kein Umgehen des TikTok-App-Audits | ✅ eingehalten | Es wurde kein Weg um die Prüfung umgangen. Der Einschränkung „Sandbox nur für private Videos" wird **nicht** entgegengewirkt; sie ist dokumentiert (Abschnitt 3.4). |
| Keine destruktiven Git-Operationen | ✅ eingehalten | Kein `reset`, `checkout --`, `clean`, `commit`, `push` auf dem Arbeitsbaum. Einziger Push: separater, neu angelegter Branch `gh-pages` aus einem temporären Verzeichnis außerhalb des Arbeitsbaums. |
| Keine vorgetäuschten Testergebnisse | ✅ eingehalten | Alle Zahlen stammen aus tatsächlich ausgeführten Läufen; Logdateien sind referenziert. |
| Keine eigenmächtige Aktivierung der Agenten | ✅ eingehalten | Kein Controller-/Supervisor-/Engine-Start, kein Discovery-, Publishing- oder Browser-Dienst gestartet. Steuerungsdienst `:3031` blieb aus. |
| Keine fremden Änderungen überschrieben | ✅ eingehalten | Snapshot vor Arbeit: `/tmp/opencode/phase-tiktok/before.status` (27 Einträge) und `before.diff`. Nachkontrolle: **0 vorgefundene Änderungen verloren**. Die Website wurde in einem neuen Verzeichnis `website/` angelegt. |
| Keine doppelte Implementierung | ✅ eingehalten | Credential-Eingabe geprüft und **nicht** neu gebaut (Abschnitt 6). Bestehende Vercel-Seite geprüft, als Designvorlage wiederverwendet statt dupliziert. |

---

## 3. TikTok Desktop OAuth

### 3.1 Eignung geprüft (offizielle TikTok-Dokumentation, Stand 26./30.11.2026)

| Prüfpunkt | Quelle | Befund |
|---|---|---|
| Loopback-Redirect erlaubt? | `doc/login-kit-desktop` | ✅ Nur `localhost`/`127.0.0.1`, **Port Pflicht**, absolut, statisch, `http` **oder** `https` |
| PKCE? | ebenso | ✅ Pflicht für Desktop, `code_challenge_method` immer `S256`, **hex-Encoding von SHA256** (nicht base64url wie RFC 7636) |
| Token-Endpunkt? | `doc/oauth-get-a-user-access-token` | ✅ `POST https://open.tiktokapis.com/v2/oauth/token/`, form-urlencoded, `code_verifier` „Required for mobile and desktop apps" |
| Content Posting in Sandbox? | `doc/add-a-sandbox` + Content-Posting-Doku | ⚠️ Kein Zugang zur Content Posting API für **öffentliche** Videos; unaudierte Clients auf private Sichtbarkeit beschränkt → nutzbar, aber nur mit privaten (SELF_ONLY) Posts |

**Ergebnis: Desktop Login passt.** Kein öffentliches HTTPS, kein Tunnel, keine Port-3000-Freigabe nötig.

### 3.2 Umgesetzte Änderungen

| Datei | Änderung |
|---|---|
| `src/api-integration-center/adapters.ts` | `PkceEncoding` (`base64url` \| `hex`), `pkceChallenge(verifier, encoding)`, `pkce`-Flag in `buildAuthorizationUrl` und `exchangeAuthorizationCode` |
| `src/api-integration-center/catalog.ts` | `pkceEncoding: 'hex'` für `tiktok`; Feld in `ProviderDefinition` dokumentiert |
| `src/api-integration-center/service.ts` | `tiktokOAuthMode()` (Fail-Closed), `desktopLoopbackRedirectUri()`, `pkceEncodingFor()`, `packChallenge()`/`unpackChallenge()` mit `hex:`-Präfix, Desktop-Zweig in Start und Callback |
| `src/index.ts` | Fehlercodes `INVALID_TIKTOK_OAUTH_MODE`, `TIKTOK_DESKTOP_LOOPBACK_REQUIRED` als **503** |
| `.env.example` | `TIKTOK_OAUTH_MODE=` mit vollständiger Doku |

**Designentscheidungen:**

- **Strikt opt-in.** Default bleibt `web`; nur `TIKTOK_OAUTH_MODE=desktop` aktiviert den Desktop-Flow. Jeder andere Wert scheitert mit `INVALID_TIKTOK_OAUTH_MODE` statt still auf den Web-Flow zurückzufallen.
- **Encoding reist mit dem Challenge.** Der gespeicherte Wert lautet `hex:<64hex>`; die Verifizierung nutzt genau das Encoding, das ihn erzeugt hat. Ein Konfigurationswechsel zwischen Start und Callback kann nie still mismatchen, sondern scheitert mit `PKCE_VERIFICATION_FAILED`.
- **`code_verifier` nur bei PKCE.** Dadurch bleiben YouTube-Flows unberührt.
- **Loopback ableitend und fail-closed.** Die URI wird aus dem Request-Origin abgeleitet; Nicht-Loopback oder fehlender Port → `TIKTOK_DESKTOP_LOOPBACK_REQUIRED` (503), nie eine an TikTok gesendete URI, die es zurückweisen würde.

**Prüffolge unverändert:** Start = `requireAuthWorkspace` + `requireOperatorRole`. Callback = Session → signiertes OAuth-Cookie → State-Hash → OWNER/ADMIN → erst danach PKCE. Der State wird erst **nach** allen lokalen Prüfungen verbraucht.

### 3.3 Exakte TikTok-Callback-URI

```
http://127.0.0.1:3000/api/api-integrations/oauth/tiktok/callback
```

**Nachweise:**

- Abgeleitet aus `defaultRedirectPath` (`catalog.ts`) + Request-Origin `http://127.0.0.1:3000`.
- Live geprüft: `GET /api/api-integrations/oauth/tiktok/callback` ohne Parameter → **HTTP 400 `{"error":"INVALID_OAUTH_CALLBACK"}`** (Pfad existiert, also kein 404).
- Live abgeleitet im gestarteten Flow: `redirectUri` = exakt der obige String.
- Erfüllt alle vier TikTok-Regeln: absolut, statisch, ohne Query/Fragment, Host `127.0.0.1` mit explizitem Port.

> **Wichtig:** Die App muss über **`http://127.0.0.1:3000`** geöffnet werden, nicht über `localhost:3000` — das ist eine andere Origin und würde Redirect-URI und Cookie-Origin entkoppeln.

### 3.4 Live-Verifikation gegen den laufenden Server

Ausgeführt am 3.12.2026 gegen `http://127.0.0.1:3000` mit Testwerten (keine echten Secrets):

```
redirectUri    : http://127.0.0.1:3000/api/api-integrations/oauth/tiktok/callback
authorize      : https://www.tiktok.com/v2/auth/authorize/
scope          : user.info.basic,video.publish
PKCE-Methode   : S256
challenge      : 64 Zeichen, hex64=true
state gesetzt  : true
```

**Bedeutung:** Ein 64-stelliger Hex-Challenge wird **nur** im Desktop-Modus erzeugt. Der Web-Flow sendet gar kein `code_challenge`. Damit ist nachgewiesen, dass `TIKTOK_OAUTH_MODE=desktop` im laufenden Server wirksam ist.

**Cookie beim Start** (Auszug):

```
ugc_api_oauth=…; Path=/; HttpOnly; SameSite=Lax; Max-Age=600
```

Stimmt mit der dokumentierten Spezifikation überein (signiert, 10 Minuten, `HttpOnly`, `SameSite=Lax`).

### 3.5 Testergebnisse

`tests/api-integrations-oauth.test.ts` — **15/15 grün**

Neu hinzugefügt (7):

1. Desktop-Modus leitet Loopback-Redirect ab und erzeugt hex-kodiertes S256-PKCE — inklusive Gegenprobe `challenge === SHA256(verifier).hex`, Verifier 43–128 Zeichen aus `[A-Za-z0-9._~-]`, `HttpOnly` + `SameSite=Lax`, kein Secret im Response-Body.
2. Desktop-Callback tauscht den Code mit dem gespeicherten Verifier aus (`code_verifier` im Token-Body).
3. **Falscher Verifier** → 403 `PKCE_VERIFICATION_FAILED`, Token-Austausch nicht ausgeführt, **State bleibt unverbraucht** (durch erfolgreichen Nachversuch bewiesen).
4. **Fehlender Verifier** → 403 `PKCE_VERIFICATION_FAILED`.
5. Session-, State- und Cookie-Guards erhalten; Nicht-Loopback-Base → 503 `TIKTOK_DESKTOP_LOOPBACK_REQUIRED`; unbekannter Modus → 503 `INVALID_TIKTOK_OAUTH_MODE`.
6. TikTok-Web-Flow unverändert (kein PKCE, kein Verifier).
7. **Beide YouTube-Flows** auf der tatsächlich registrierten Origin `http://127.0.0.1:3000` — exakte Redirect-URIs, ohne PKCE, jeweils 200.

Zusätzlich 7 weitere API-Integration-Suiten: **24/24 grün**.

### 3.6 Einschränkung, die nicht beseitigt wird

Die Sandbox erlaubt die Content Posting API **nicht für öffentliche Videos**; unaudierte Clients sind auf private Sichtbarkeit beschränkt. Das ist eine Entscheidung von TikTok und wird **nicht** umgangen. Öffentliche Veröffentlichungen setzen den bestandenen App-Audit voraus.

---

## 4. Öffentliche Website

### 4.1 Prüfung der vorhandenen Website und Vercel-Konfiguration

| Prüfung | Befund |
|---|---|
| `vercel.json` / `.vercel` im Repo | **Nicht vorhanden** — nie verlinkt |
| `vercel whoami` | **Logged out** → bestehende Deployment nicht pflegbar |
| `git log --all -- '*vercel*'` | **Leer** — keine Vercel-Konfiguration jemals im Repository |
| Bestehende Seite `https://ugc-affiliate-creator-clipping-os.vercel.app` | **HTTP 200**, statische Übersichtsseite (Start, Module, Funktionsschema, Roadmap). **Quelltext liegt nirgends auf der Platte** und ist nicht aus dem Repository ableitbar |
| GitHub Pages | war **nicht** aktiv (404 vor Einrichtung) |
| Doppelte Implementierung | **Vermieden** — die bestehende Seite wurde als Designvorlage (Farbwelt, Wortmarke, Aufbau) verwendet und die neue Website als **Erweiterung** um die fehlenden Seiten angelegt |

### 4.2 Hosting

**GitHub Pages** — kostenlos, da Repository öffentlich.

| | |
|---|---|
| Basis-URL | `https://kaishinglo-create.github.io/ugc-affiliate-creator-clipping-os/` |
| Quelle | Branch `gh-pages`, Pfad `/` |
| HTTPS | erzwungen (`http://` → **301** auf `https://`) |
| Vorgehen | Website wurde in einem **separaten temporären Verzeichnis** zu eigenem Branch `gh-pages` gepusht. Der dreckige Arbeitsbaum auf `feature/phase-l` wurde **nicht** committet, nicht gestasht und nicht verändert. |
| `.nojekyll` | gesetzt |

**Veröffentlichung war ausdrücklich beauftragt** („Kostenloses statisches Hosting verwenden und öffentliche URLs auf HTTP 200 prüfen"). Auf dem Arbeitsbaum wurden **keine** Commits erzeugt.

### 4.3 Öffentliche URLs — HTTP 200 geprüft

| Pfad | HTTP |
|---|---|
| `/` | **200** |
| `/index.html` | **200** |
| `/features.html` | **200** |
| `/roadmap.html` | **200** |
| `/privacy.html` | **200** |
| `/terms.html` | **200** |
| `/imprint.html` | **200** |
| `/contact.html` | **200** |
| `/data.html` | **200** |
| `/styles.css` | **200** |
| `/assets/mark.svg` | **200** |

Zusätzlich lokal auf Loopback (`127.0.0.1:4173`) geprüft: alle Seiten **200**, **alle internen Links 200**, Server danach gestoppt.

Vollständige Basis:

```
https://kaishinglo-create.github.io/ugc-affiliate-creator-clipping-os/
```

### 4.4 Seiten und Rechtstexte

| Seite | Inhalt |
|---|---|
| `index.html` | Startseite, Betriebsmodell, sechs Geschäftsbereiche mit Status, Rechtslinks |
| `features.html` | Funktionsübersicht: implementiert vs. geplant, Abschnitt „Bewusst nicht vorhanden" |
| `roadmap.html` | Phasen K–T mit Status, Zuordnung zu den sechs Geschäftsbereichen |
| `privacy.html` | Datenschutz aus tatsächlich implementierter Verarbeitung |
| `terms.html` | Nutzungsbedingungen, erlaubte Nutzung, Haftung |
| `imprint.html` | Anbieterkennzeichnung — **unvollständig, als Blocker ausgewiesen** |
| `contact.html` | Kontaktweg über das öffentliche Repository |
| `data.html` | Kontotrennung, Rollen, vorhandene und fehlende Löschmöglichkeiten |

**Grundsatz der Rechtstexte:** ausschließlich aus der im Quellcode nachweisbaren Datenverarbeitung. Es wird **keine** Konformität mit besonderen Datenschutzvorschriften behauptet — das Repository kennzeichnet seinen Rechtsstatus selbst mit `legalComplianceClaimed: false`, und die Seite übernimmt das wörtlich.

**Faktenbasis (jeweils mit Codebeleg geprüft):**

- Registrierung: `email` (max. 254), `password` (10–200), optional `name`, `workspaceName`, `workspaceSlug`
- Passwort: **bcrypt mit 12 Runden** (`lib/auth.ts`), nie im Klartext
- Genau zwei Cookies: `ugc_session` (7 Tage, `HttpOnly`, `SameSite=Lax`, `Secure` nur in Production) und `ugc_api_oauth` (10 Min., `HttpOnly`, `SameSite=Lax`, signiert)
- Rollen `OWNER`/`ADMIN`/`MEMBER` mit PostgreSQL FORCE-RLS
- Audit-Logging mit Redaktion, keine rohen AI-Prompts, **keine** automatische Aufbewahrungsfrist
- Medien lokal unter `ugc-media/<workspaceId>`, Verarbeitung lokal via ffmpeg/whisper.cpp
- **Keine** Zahlungsabwicklung, **keine** Analytics/Telemetry/Error-Reporting, **keine** rohen IP-Adressen
- Optional und derzeit deaktiviert: Ollama Cloud, YouTube-API-Schlüssel, Discovery-MCP, Live-Publishing (`PUBLISHING_LIVE_ADAPTERS=0`), Browser-Laufzeit (nur Loopback)

**Ausdrücklich nicht behauptet** (auf der Website als fehlend gekennzeichnet): E-Mail-Verifizierung, Passwort-Reset, Benutzerkontolöschung, Datenexport, GDPR-/Compliance-Konformität, Amazon-KDP-Integration, „AI Marketing Agency", Impressumsangaben.

### 4.5 Branding und Logo

- **Im Repository existiert kein offizielles Logo-Asset** (keine SVG/PNG/WEBP-Datei, kein Wortmarke-Text im Quelltext).
- Erstellt wurde eine **typografische Wortmarke** „UGC OS" plus eine neu gezeichnete geometrische Bildmarke (`website/assets/mark.svg`).
- Farbwelt und Typografie übernommen von der bestehenden Projektübersicht (`#101819` / `#172324` / `#354849` / `#eff6ed` / `#b3c5bd` / `#d9fc91`), damit Branding durchgängig bleibt.
- **Kennzeichnung:** Diese Wortmarke ist **neu erstellt und nicht als offiziell bestätigt**. Sobald ein offizielles Logo vorliegt, ist `website/assets/mark.svg` zu ersetzen.

### 4.6 Geschäftsbereiche

| Bereich | Status | Beleg |
|---|---|---|
| **UGC Affiliate** | ✅ vorhanden | Recherche, Kampagnen, Skripte, Affiliate-Auswertung, Kalender im laufenden Code |
| **Clipping** | ✅ vorhanden | Lokale Pipeline mit Transkription, Untertiteln, Thumbnails, Exportformaten |
| **Agent Control** | ✅ vorhanden | Ansicht `Agent Control` in `public/app.js`/`public/index.html`, angebunden an `/api/agents` und `/api/agent-tasks`; dazu STOP-Gate, Job-Queue, Rollenprüfung |
| **Creator Revenue** | ⚠️ geplant | Analyseansicht vorhanden; Bereichsumsetzung (Phase M) steht aus, echte Einnahmen **nicht** nachgewiesen |
| **Amazon KDP** | ⚠️ geplant | Nur Roadmap-Eintrag (Phase R), **keine** Integration im Code |
| **AI Marketing Agency** | ⚠️ geplant | **Im Repository nicht vorhanden** — kein Modul, kein Code, keine Roadmap-Phase |

Alle sechs Bereiche sind auf Startseite, Funktionsübersicht und Roadmap abgebildet; geplante Funktionen sind überall mit dem Badge **„Geplant"** gekennzeichnet.

---

## 5. Lokale Konfiguration für `TIKTOK_OAUTH_MODE=desktop`

```
.env:77  TIKTOK_OAUTH_MODE=desktop
```

| Prüfung | Ergebnis |
|---|---|
| Schlüssel in `.env` gesetzt | ✅ ja (mit Kommentarzeile ergänzt) |
| `.env` gitignored | ✅ `.gitignore:3` |
| `.env` im Git-Status | ✅ **nicht** enthalten |
| `TRUST_PROXY` | ✅ unverändert `TRUST_PROXY=0` |
| `PUBLISHING_LIVE_ADAPTERS` | ✅ unverändert `0` |
| `API_INTEGRATIONS_OAUTH_BASE_URL` | ✅ weiterhin unset (0 Zeilen) |
| STOP-Gate | ✅ vorhanden |
| Parser fail-closed | ✅ `tiktokOAuthMode()` vorhanden, Default `web`, unbekannter Wert → `INVALID_TIKTOK_OAUTH_MODE` |
| Wirksam im laufenden Server | ✅ live nachgewiesen über den 64-hex-Challenge (Abschnitt 3.4) |

Der Dienst wurde nach dem Setzen neu gestartet, damit `import 'dotenv/config'` den Wert lädt.

---

## 6. Sichere Eingabe der Sandbox-Credentials

**Vorhanden — nicht doppelt implementiert.**

| Prüfpunkt | Befund |
|---|---|
| UI-Feld vorhanden | ✅ `public/app.js:1111-1112`, Formular `api-integration-credential-form` |
| Passwortfeld | ✅ `type="password"` |
| Serverseitige Verschlüsselung | ✅ `encryptCredential` — AES-256-GCM |
| Route | ✅ `POST /api/api-integrations/:provider/credentials` (`src/index.ts:4414`), Rate-limit 20/min, `requireAuthWorkspace` + `requireOperatorRole` |
| Rückgabe im Klartext | ✅ nein — Antwort enthält nur `credentialHint` (`hmac-sha256:…`), Status und Zeitstempel |
| Live geprüft | ✅ Speicherung erfolgreich, kein Secret im Response |
| Secrets in Logs/Frontend | ✅ Secret-Scans ohne Treffer |

**Entscheidung:** Es wurde bewusst **kein** zweites Eingabefeld gebaut, weil eine sichere, verschlüsselte Eingabe bereits existiert.

---

## 7. TikTok-Portal-Formularwerte

Zum Eintragen im TikTok Developer Portal (Sandbox-Bestehendes App, Desktop Login Kit).

### 7.1 Autorisierung und Token

| Feld | Wert |
|---|---|
| Produkt / Kit | **Login Kit for Desktop** |
| Authorization URL | `https://www.tiktok.com/v2/auth/authorize/` |
| Token URL | `https://open.tiktokapis.com/v2/oauth/token/` |
| HTTP-Methode (Token) | `POST`, `application/x-www-form-urlencoded` |
| Redirect URI | `http://127.0.0.1:3000/api/api-integrations/oauth/tiktok/callback` |
| PKCE | erforderlich, `code_challenge_method=S256`, **SHA256 hex-kodiert** (64 Zeichen, `[0-9a-f]`) |
| `code_verifier` im Token-Request | **ja** (Pflicht für Desktop) |
| Scopes | `user.info.basic,video.publish` |
| Scope-Trennzeichen | `,` (kein Leerzeichen) |
| Client-Parameter (Authorize) | `client_key` (nicht `client_id`) |
| Client-Parameter (Token) | `client_key` + `client_secret` |
| Weitere Token-Parameter | `grant_type=authorization_code`, `code`, `redirect_uri`, `code_verifier` |
| Response-Felder | `access_token`, `refresh_token` |
| Erwartetes Ergebnis | `status: CONFIGURED` nach erfolgreichem Callback |

### 7.2 Lokale Konfiguration

| Feld | Wert |
|---|---|
| `TIKTOK_OAUTH_MODE` | `desktop` |
| `TIKTOK_CLIENT_KEY` | aus dem Portal einsetzen (nicht im Repository) |
| `TIKTOK_CLIENT_SECRET` | aus dem Portal einsetzen (nicht im Repository) |
| `TIKTOK_REFRESH_TOKEN` | nach erstem Lauf |
| `API_INTEGRATIONS_OAUTH_BASE_URL` | **leer lassen** (Desktop leitet den Loopback-Origin selbst ab) |
| `TRUST_PROXY` | `0` — unverändert |

### 7.3 Website- und Rechts-URLs

| Feld | Wert |
|---|---|
| Website-URL | `https://kaishinglo-create.github.io/ugc-affiliate-creator-clipping-os/` |
| Datenschutz-URL | `https://kaishinglo-create.github.io/ugc-affiliate-creator-clipping-os/privacy.html` |
| Nutzungsbedingungen-URL | `https://kaishinglo-create.github.io/ugc-affiliate-creator-clipping-os/terms.html` |
| Impressums-URL | `https://kaishinglo-create.github.io/ugc-affiliate-creator-clipping-os/imprint.html` — **inhaltlich noch unvollständig, siehe Blocker B1** |
| Kontakt-URL | `https://kaishinglo-create.github.io/ugc-affiliate-creator-clipping-os/contact.html` |

Alle vier Adressen sind auf HTTP **200** geprüft und werden über HTTPS ausgeliefert.

### 7.4 Redirect-URI — Regeln, die der Wert erfüllt

| TikTok-Regel | Erfüllt |
|---|---|
| absolut (`http://…`) | ✅ |
| statisch, ohne Query/Fragment | ✅ |
| Host `127.0.0.1` oder `localhost` | ✅ |
| Port explizit angegeben | ✅ `:3000` |
| exakt gleich bei Authorize und Token | ✅ (gleicher String aus `record.redirectUri`) |

### 7.5 App-Beschreibung (vorbereitet)

> Desktop client for a local UGC content-production workspace. The app connects
> creator accounts for basic profile verification and content posting. The
> redirect URI uses an explicit loopback port as required by the Desktop Login
> Kit, with S256 PKCE (hex-encoded SHA256) and a signed, short-lived state
> cookie. No public endpoint is exposed; the callback runs on the developer's
> own machine. Publishing is currently disabled by configuration and no public
> posts are created. Sandbox testing is limited to private posts until app
> review.

### 7.6 Bereits im Portal erledigt (vom Betreiber)

- Bestehende Sandbox gefunden, beide Testkonten eingetragen
- Desktop, Login Kit, Beschreibung und Kategorie ergänzt

---

## 8. Quality Gates

### 8.1 Vor dem Abschluss ausgeführt

| Gate | Befund |
|---|---|
| `tsc --noEmit -p tsconfig.json` | **Exit 0** |
| `eslint .` (vollständig) | **Exit 0**, keine Meldungen |
| Build (`tsc -p tsconfig.json` + Generated-Copy) | **Exit 0**, 240 JS-Dateien in `dist/` |
| `tests/api-integrations-oauth.test.ts` | **15/15** |
| 7 API-Integration-Suiten | **24/24** |

### 8.2 Vollständiger QA-Lauf (`scripts/qa-full.mjs`)

Ausgeführt über den finalen Stand, isolierte PostgreSQL, `--maxWorkers=1`:

```
Log:    /tmp/opencode/qa-full-run3.log
Report: /tmp/opencode/qa-full/qa-full-2026-12-03T02-13-49-532Z-20226/report.json
```

| Kennzahl | Ergebnis |
|---|---|
| Outcome | **`passed`** |
| Exit-Code | **0** |
| Testdateien | **129 bestanden (129)** |
| Tests | **519 bestanden (519)** |
| Fehler | **0** (`failures: []`) |
| Watchdog | nicht ausgelöst |
| Services | Browser von QA gestartet und nach Abschluss beendet/restoret, `ugc`/`control` unangetastet |

Vor diesem Lauf wurde geprüft, ob parallel geschrieben wird: **keine Datei in `src/`, `tests/`, `public/`, `lib/`, `scripts/`, `prisma/` in den 15 Minuten vor den Gates verändert.**

### 8.3 Abschließender Testlauf

Ein zusätzlicher vollständiger `vitest run` wurde über den finalen Stand gestartet; Ergebnis siehe Abschnitt 10 (aktualisiert nach Abschluss).

### 8.4 Weitere Live-Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `GET /health` | **200** `{"status":"ok"}` |
| `GET /ready` | **200** |
| `GET /` | **200** |
| TikTok-Callback ohne Parameter | **400** `INVALID_OAUTH_CALLBACK` (Pfad existiert) |
| TikTok-Start ohne Anmeldung | **401** `NOT_AUTHENTICATED` |
| Desktop-Start mit Anmeldung | **200**, Loopback-Redirect + Hex-PKCE (Abschnitt 3.4) |
| Löschung ohne Bestätigung | **400** `CONFIRM_REQUIRED` |
| Löschung mit falschem Slug | **400** `CONFIRMATION_MISMATCH` |
| Löschung korrekt | **200**, vollständige Aufräumliste |
| Öffentliche Website (11 Pfade) | alle **200** |

---

## 9. Verbleibende externe Blocker

Diese Punkte sind **nicht** technisch lösbar und erfordern Angaben, Zugangsdaten oder Freigaben von außen.

### B1 — Anbieterangaben für das Impressum fehlen 🔴

**Betroffen:** `imprint.html`, `privacy.html` (Abschnitt 1), `terms.html` (Rechtswahl), Portal-Feld Impressums-URL.

Im gesamten Repository sind **keine** Anbieterdaten hinterlegt. Bekannt sind ausschließlich:

- `LICENSE:3` → `Copyright (c) 2026 kaishinglo1982`
- GitHub-Konto `kaishinglo-create`

**Benötigt:**

- Name bzw. Firmenname
- ladungsfähige Anschrift (ein Postfach genügt nicht)
- Kontaktmöglichkeit (E-Mail oder Telefon)
- vertretungsberechtigte Person (bei juristischer Person/Gesellschaft)
- Registernummer und Registergericht (falls eingetragen)
- Umsatzsteuer-Identifikationsnummer (falls steuerpflichtig)
- ladungsfähige Anschrift der verantwortlichen Person für redaktionelle Inhalte
- Teilnahme/Nichtteilnahme an einem Streitbeilegungsverfahren

**Nichts wurde erfunden.** Die Seite weist den Status ausdrücklich als unvollständig aus und listet jede fehlende Angabe einzeln.

### B2 — Keine Kontakt-E-Mail hinterlegt 🔴

Es existiert keine Kontakt-E-Mail, keine Telefonnummer, keine Anschrift. Der einzige dokumentierte Kontaktweg ist die öffentliche GitHub-Issue-Funktion — mit dem Nachteil, dass sie öffentlich ist. Für datenschutzbezogene Anfragen wäre eine nicht öffentliche Adresse erforderlich.

### B3 — TikTok-Sandbox-Zugangsdaten fehlen 🔴

`TIKTOK_CLIENT_KEY` und `TIKTOK_CLIENT_SECRET` liegen nur im TikTok-Portal vor und wurden hier nicht ausgegeben. **Ohne sie ist ein echter TikTok-Autorisierungslauf nicht möglich.**

- Nachweislage: Der Adapter ist bis zum Token-Austausch verifiziert (Unit-/Integrationstests + Live-Ableitung des Authorize-URLs). Ein vollständiger Lauf gegen den echten TikTok-Endpunkt **ist noch nicht ausgeführt worden.**
- Für den vorgesehenen Desktop-Weg sind **keine** Google-Zugangsdaten erforderlich.

### B4 — TikTok-App-Audit für öffentliche Veröffentlichung 🟡

Die Sandbox erlaubt keine öffentlichen Videos. Öffentliche Beiträge setzen den bestandenen App-Audit voraus. **Wird nicht umgangen.** Bis dahin bleiben Posts privat (`SELF_ONLY`), und Live-Publishing ist zusätzlich konfigurationstechnisch abgeschaltet.

### B5 — Kein offizielles Logo-Asset 🟡

Im Repository existiert keine Logodatei. Verwendet wird eine neu erstellt, typografische Wortmarke plus geometrische Bildmarke, **ausdrücklich nicht als offiziell bestätigt gekennzeichnet**. Ersetzung durch ein offizielles Logo ist vorzunehmen, sobald eines vorliegt.

### B6 — Bestehende Vercel-Seite nicht pflegbar 🟡

`vercel whoami` → *Logged out*; kein `.vercel`-Verlinkung im Repository. Die bestehende Seite unter `https://ugc-affiliate-creator-clipping-os.vercel.app` liefert weiterhin HTTP 200, kann aber nicht aktualisiert werden. Sie bleibt als GitHub-`homepageUrl` eingetragen und wurde **nicht** verändert. Die neuen Rechtstexte sind ausschließlich über GitHub Pages erreichbar.

### B7 — Nicht implementierte Rechtefunktionen 🟡

Bewusst dokumentiert, **nicht** als vorhanden ausgegeben:

- Benutzerkontolöschung — nicht vorhanden
- Export personenbezogener Daten — nicht vorhanden
- E-Mail-Bestätigung der Registrierung — nicht vorhanden
- Passwort-Wiederherstellung — nicht vorhanden
- automatische Aufbewahrungs- und Löschfristen — nicht vorhanden

### B8 — Dienste im aktuellen Zustand 🟢

| Dienst | Port | Status |
|---|---|---|
| UGC-Web-App | 3000 | **aktiv**, HTTP 200 |
| Control Center | 3031 | **nicht gestartet** (bewusst, keine Agentenaktivierung) |
| Browser-Laufzeit | 3200 | **zum Prüfzeitpunkt nicht aktiv** — wurde für die Gates nicht benötigt, da der QA-Lauf seinen eigenen Browser verwaltet; nicht eigenmächtig gestartet, da STOP aktiv ist |

---

## 9a. Ergebnis-Update Testlauf

Wird nach Abschluss des laufenden vollständigen `vitest run` ergänzt.

---

## 10. Was nicht getan wurde

- ❌ Kein Commit, kein Push und kein Merge auf `feature/phase-l` bzw. dem Arbeitsbaum
- ❌ Kein `git reset`, `git checkout --`, `git clean` oder andere destruktive Operation
- ❌ Keine Änderung an `TRUST_PROXY`, `API_INTEGRATIONS_OAUTH_BASE_URL` oder `PUBLISHING_LIVE_ADAPTERS`
- ❌ Keine Entfernung oder Änderung von `docs/completion/controller/STOP`
- ❌ Kein Tunnel, kein öffentlich gemachtes Backend, keine Port-Freigabe nach außen
- ❌ Keine Anlage kostenpflichtiger Dienste oder Accounts
- ❌ Keine Ausgabe von Secrets, Zugangsdaten oder Token-Werten
- ❌ Kein Start des Control Center, der Engine, der Discovery oder des Publishings
- ❌ Kein Umgehen des TikTok-App-Audits
- ❌ Kein Erfundenes in Rechtstexten oder Impressum
- ❌ Keine Überarbeitung fremder, uncommitted Änderungen

---

## 11. Artefakte und Nachweise

| Artefakt | Pfad |
|---|---|
| Öffentliche Website (Quelle) | `website/` (8 Seiten, `styles.css`, `assets/mark.svg`) |
| Veröffentlichter Branch | `gh-pages` (separates temporäres Verzeichnis, eigener Commit) |
| Vorher-Snapshot Arbeitsbaum | `/tmp/opencode/phase-tiktok/before.status`, `before.diff` |
| QA-Lauf-Log | `/tmp/opencode/qa-full-run3.log` |
| QA-Report | `/tmp/opencode/qa-full/qa-full-2026-12-03T02-13-49-532Z-20226/report.json` |
| Abschließender Testlauf | `/tmp/opencode/final-vitest.log` |
| OAuth-Tests | `tests/api-integrations-oauth.test.ts` |
| Desktop-Implementierung | `src/api-integration-center/{adapters,catalog,service}.ts` |
