# K.6 — Bedrohungsmodell, Datenschutz und Sicherheitsnachweis

Stand: 2026-11-30 · Branch `main` mit uncommitteten Phase-K-Änderungen ·
Basis `a159c83`.

Dieses Dokument beschreibt den **technischen** Sicherheitsstand der lokalen
Anwendung. Es ist kein Zertifizierungs- oder Rechtsnachweis. Externe Systeme
sind nur dann als verifiziert markiert, wenn ein echter Zugriff belegt ist.

Statuslabels: `LOCAL_IMPLEMENTED`, `LOCAL_VERIFIED`, `GITHUB_INTEGRATED`,
`EXTERNAL_LIVE_VERIFIED`, `EXTERNAL_BLOCKED`, `HARDWARE_BLOCKED`,
`APPROVAL_PENDING`.

## 1. Schutzgüter

| Gut | Speicherort | Schutzbedarf |
|---|---|---|
| Workspace-Daten (Items, Jobs, Kampagnen, Affiliate) | PostgreSQL, workspace-scoped Tabellen mit RLS | Vertraulichkeit, Integrität, Löschbarkeit |
| Medien-Uploads und Downloads | lokales Dateisystem unter `ugc-media/<workspaceId>/` | Vertraulichkeit, Integrität, Löschbarkeit |
| Zugangsdaten Dritter (OAuth/API) | `ApiCredential`/`PublishingAccountCredential`, verschlüsselt | Vertraulichkeit |
| Session-Cookies/JWT | Browser, `Session`-Tabelle | Authentizität, Diebstahlschutz |
| Audit-Evidenz | `AuditEvent` (Workspace- und globale Receipts) | Integrität, Nachvollziehbarkeit |
| KI-Prompts und -Antworten | Audit-Metadaten, keine Rohprompts im Standard-Audit | Vertraulichkeit, Kostenkontrolle |
| Secrets (DB, JWT, Ollama) | Prozessumgebung, nie Frontend | Vertraulichkeit |

## 2. Akteure und Vertrauensgrenzen

- **Anonym**: nur `/health`, `/ready`, Signup/Login und öffentliche Affiliate-
  Redirects; keine Workspace-Daten.
- **Mitglied**: Session + `X-Workspace-Id`, Mitgliedschaft in genau diesem
  Workspace; darf lesen/schreiben, aber keine Operator-Aktionen.
- **Admin**: zusätzlich Operator-Aktionen (Scheduler, Discovery, Privacy-Purge).
- **Owner**: zusätzlich irreversible Workspace-Löschung.
- **Lokaler Betreiber/Prozess**: Zugriff auf `.env`, PostgreSQL und Dateisystem;
  wird als vertrauenswürdig, aber fehleranfällig behandelt.
- **Externe Provider** (Ollama Cloud, YouTube/TikTok/Instagram, API-Anything):
  außerhalb der Vertrauensgrenze; Antworten werden validiert, Quoten sind
  unbekannt.

## 3. Bedrohungen und Maßnahmen

| ID | Bedrohung | Vektor | Maßnahme | Nachweis | Restrisiko |
|---|---|---|---|---|---|
| T1 | Fremdzugriff auf Workspace-Daten | fehlende/gefälschte `X-Workspace-Id` | Session-JWT + Membership-Prüfung in `requireAuthWorkspace`; 401/403 | `tests/workspace-isolation.test.ts`, `tests/k2-rls-exceptions.test.ts` | Gestohlene Session bis Ablauf/Logout |
| T2 | RLS-Umgehung durch fehlenden Workspace-Kontext | direkte Queries ohne `withWorkspaceTransaction` | `FORCE ROW LEVEL SECURITY` auf 55 Tabellen; 4 bewusst ausgenommene Tabellen mit negativen Tests | `scripts/k1-rls-audit.mjs`, `docs/testing/evidence/phase-k/rls-audit.json` | Lokaler Superuser (`u0_a304`) bypassed RLS; CI/QA nutzt `ugc_os_app` ohne Superuser/BYPASSRLS |
| T3 | Session-Fälschung | schwaches/fehlendes JWT-Secret | `SESSION_JWT_SECRET` ≥ 32 Zeichen, fail-closed, kein statischer Fallback | `tests/security.test.ts` | Secret-Kompromittierung |
| T4 | Cookie-Diebstahl/XSS | Frontend, Header | `HttpOnly`, `SameSite=Lax`, `Secure` in Produktion; Helmet-CSP ohne Inline-Skripte | `src/index.ts`, `lib/auth.ts` | Kein WAF; kompromittierter Client |
| T5 | CSRF auf zustandsändernden Routen | Cross-Site-Requests | `SameSite=Lax`; JSON-/Header-basierte API; keine cookiebasierten GET-Mutationen | Code-Review + Browser-Gates | Kein zusätzliches CSRF-Token |
| T6 | Brute Force / Ressourcenerschöpfung | Login, globale API | Global 100 req/min, Login/Signup 10 req/min, Fastify-Bodylimit 1 MB, Medien 8 MB (max. 32 MB) | Code-Review `src/index.ts`; kein dedizierter Rate-Limit-Test | Kein verteiltes Rate-Limit |
| T7 | Pfad-Traversal beim Medienzugriff | Dateiname/Storage-Pfad | Namensregex, keine `..`, Auflösung unter `ugc-media/<workspaceId>` | `tests/media-ingest.test.ts`, `tests/media-api.test.ts` | Fehlkonfiguration `UGC_MEDIA_TMP_DIR` |
| T8 | SSRF beim URL-/Medien-Download | beliebige URLs, Redirects, DNS-Rebinding | Schema-/Host-/IP-Prüfung, DNS-Pinning, manuelle Redirect-Validierung, Größenlimit | `tests/media-download.test.ts`, `tests/media-download-pinning.test.ts` | Neue DNS-/Netzwerk-Tricks |
| T9 | Secret-Leak in Logs/Antworten | Fehlertexte, Audit-Daten | `redactText`/`redactData`, generische 5xx-Antworten, keine Secrets im Frontend | `tests/media-error-redaction.test.ts`, Secret-Scan | Unbekannte neue Logpfade |
| T10 | Unautorisierte Workspace-Löschung | Mitglied/Admin/gefälschte Bestätigung | nur `OWNER`; `confirm: true` + exakter Workspace-Slug; Audit-Receipt | `tests/k6-workspace-erasure.test.ts` | Owner-Irrtum; keine Wiederherstellung nach Löschung |
| T11 | Unvollständige Datenlöschung | FK-Cascades, Medien, Audit | Workspace-Cascade + explizite `AgentRun`/`AuditEvent`-Löschung + Medienverzeichnis; Receipt ohne Pfade | `tests/k6-workspace-erasure.test.ts` | Backups, Logs, Browser-Caches, externe Providerkopien sind nicht abgedeckt |
| T12 | Prompt-Injection/feindliche Modellantwort | externe Inhalte im Prompt | Zod-Schema-Validierung, keine Tool-Ausführung aus Modelltext, Fehler statt Fabrikation | `tests/ai-gateway.test.ts`, `tests/deterministic-agent-output.test.ts` | Semantisch falsche, aber schema-konforme Ausgabe |
| T13 | Kostenexplosion durch KI | Retries, mehrere Worker | atomare Tagesreservierung per Advisory-Lock, Default 100/Workspace/Tag, `0` deaktiviert, Fehlversuche verbrauchen Slot | `tests/ai-gateway.test.ts`, `tests/k7-free-only.test.ts` | Provider-Quoten und Preise sind nicht live messbar |
| T14 | Unbemerkte Fehler/Silent Degradation | Fallbacks | `AGENT_AI_MODE=required` schlägt sichtbar fehl; `auto` markiert deterministische Ausgabe mit `_meta.fallbackReason` | `tests/k7-free-only.test.ts`, `tests/deterministic-agent-output.test.ts` | Aufrufer ignoriert `_meta` |
| T15 | Unautorisierte MCP-/Browser-Aktionen | MCP-Tools, Browser-Gateway | Operator-Rolle, URL-Validierung, Audit, STOP-/Kill-Switch-Gates | `tests/mcp-agent-policy.test.ts`, `tests/browser-gateway.test.ts` | Externe Browser-Sitzung |
| T16 | Supply-Chain-Angriff | npm-Pakete | kleine Dependency-Fläche, Lockfile, `npm audit`-Remediation | `docs/security/npm-security-remediation.md` | Neue Advisories |

## 4. Authentifizierung und Workspace-Isolation

- Signup/Login erzeugen eine serverseitige `Session` und ein signiertes
  Session-Cookie. Jede API-Anfrage benötigt zusätzlich `X-Workspace-Id`.
- `requireAuthWorkspace` prüft Session, ID-Format und Mitgliedschaft; fehlende
  oder fremde Workspaces liefern 401/403, nie Daten.
- Alle workspace-scoped Schreib- und Lesepfade laufen über
  `withWorkspaceTransaction`, das `app.current_workspace_id` setzt. Die
  PostgreSQL-Policies vergleichen `workspaceId` damit.
- Bewusste Ausnahmen: `AuditEvent`, `Membership`, `AgentRun`, `Incident`.
  Diese Tabellen werden durch explizite Membership-/Workspace-Prüfungen und
  negative Cross-Workspace-Tests abgesichert.
- Der lokale Entwicklungs-Superuser kann `FORCE RLS` umgehen. Deshalb ist der
  Nachweis in `qa:full` mit der nicht-privilegierten Rolle `ugc_os_app`
  maßgeblich; der lokale Superuser-Lauf ist kein RLS-Nachweis.

## 5. Datenschutz und Löschung

`POST /api/privacy/workspace-erasure` (nur Owner) verlangt `confirm: true` und
den exakten Workspace-Slug. In einer Transaktion werden:

1. Zähler für Item, Job, MediaSource, Membership, AgentRun und AuditEvent
   erfasst,
2. `AgentRun` und `AuditEvent` explizit gelöscht (keine FK-Cascade),
3. der `Workspace` gelöscht; alle übrigen workspace-scoped Tabellen kaskadieren,
4. anschließend das Medienverzeichnis `ugc-media/<workspaceId>` entfernt;
   Dateien außerhalb dieses Verzeichnisses werden nur gelöscht, wenn ihr Pfad
   eindeutig als `ugc-media/<workspaceId>/<name>` erkennbar ist,
5. ein globales Audit-Receipt (`workspaceId = null`,
   `workspace_erasure_completed`) mit IDs/Zählern, aber ohne Dateipfade
   geschrieben.

Bestehende Consent- und Retention-Funktionen bleiben erhalten
(`/api/privacy/consent`, `/api/privacy/retention`, `/api/privacy/purge`).
Es wird **keine** GDPR-/Rechtskonformität behauptet. Nicht abgedeckt sind
Backups, Betriebslogs, Browser-Caches, externe Providerkopien und bereits
exportierte Dateien.

## 6. Secrets und externe Integrationen

- Secrets werden nur serverseitig aus der Umgebung gelesen; `OLLAMA_API_KEY`
  ausschließlich in `src/ollama.ts`/`src/ai/provider.ts`.
- Der Secret-Scan prüft getrackte und untracked Dateien; `.env` ist nicht
  getrackt.
- YouTube/TikTok/Instagram/API-Anything sind ohne echte Zugangsdaten
  `EXTERNAL_BLOCKED`; es gibt keine Live-Verifikation und keine
  Veröffentlichung.
- Ollama Cloud ist der einzige KI-Provider. Kosten/Quoten des Kontos sind
  `NOT_MEASURED`; es gibt keinen bezahlten Fallback und keine Billing-Route.

## 7. Bekannte Grenzen

- Kein WAF, kein mTLS, keine verteilte Rate-Limitierung, kein SIEM.
- Ein-Host-Betrieb; operationales RPO/RTO ist `NOT_MEASURED` (nur
  drill-lokale Messungen).
- Controller/Supervisor bleiben gestoppt; `docs/completion/controller/STOP`
  bleibt aktiv.
- Die lokale Umgebung nutzt teilweise einen Superuser; RLS-Nachweise gelten
  für die nicht-privilegierte QA-Rolle.
- Backup-, Restore- und Löschgarantien für reale Produktionsdaten sind nicht
  erbracht.

## 8. Reproduzierbare Nachweise

```bash
# Workspace-Isolation, Auth, Fail-closed, Medien, KI-Budget
node node_modules/vitest/vitest.mjs run \
  tests/workspace-isolation.test.ts tests/security-failclosed.test.ts \
  tests/media-api.test.ts tests/media-download.test.ts \
  tests/ai-gateway.test.ts tests/k6-workspace-erasure.test.ts \
  tests/k7-free-only.test.ts

# RLS-Inventar
node scripts/k1-rls-audit.mjs

# Secret-Scan (getrackt + untracked)
node scripts/security-evidence.mjs

# Vollständige isolierte QA (nicht-privilegierte DB-Rolle)
PHASE_K_RECOVERY_STOP_FILE=/tmp/opencode/k5-no-stop-global \
  QA_FULL_TIMEOUT_MS=2400000 flock /tmp/opencode/ugc-qa-full.lock \
  node scripts/qa-full.mjs
```

Die konkreten Lauf-IDs und Ergebnisse stehen in
`docs/security/SECURITY_EVIDENCE.md` und
`docs/testing/evidence/phase-k/security-evidence.json`.
