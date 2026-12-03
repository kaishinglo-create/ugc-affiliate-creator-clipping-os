# UGC Affiliate Creator Clipping OS

Eigenständige Fastify-/TypeScript-Anwendung für drei zusammenhängende Bereiche:

- **UGC Affiliate:** Produkt- und Nischenrecherche, Skripte, Medienproduktion, Kampagnen und Affiliate-Auswertung.
- **Creator Revenue:** Kanal- und Content-Workflows sowie Performance-Auswertung; reale Einnahmen und Rentabilität sind noch nicht nachgewiesen.
- **Clipping:** Verarbeitung autorisierter Quellvideos zu Clips mit Transkription, Untertiteln, Thumbnails und Exportprofilen.

Das Ziel ist ein agentengestützter Ablauf von der Recherche bis zur freigegebenen Veröffentlichung. Das Projekt ist eigenständig, ohne CarryOS-Abhängigkeit und ohne Trading-Modul.

> **Stand: 2. Dezember 2026 — in Entwicklung, keine Produktionsfreigabe.**
> Phase K ist auf GitHub integriert. Phase L ist laut bereitgestelltem lokalem Audit abgenommen, aber noch nicht integriert. Erfolgreiche lokale Tests sind kein Nachweis für funktionierendes Live-Publishing, wirtschaftlichen Ertrag oder unbeaufsichtigten Dauerbetrieb.

## Projektstatus und Nachweise

| Bereich | Status | Nachweis / Einordnung |
|---|---|---|
| Phase K | Auf GitHub integriert | [PR #103](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/103) und [PR #104](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/104) gemergt |
| Geprüfte Code-Basis auf main | `20866bc02aff3fe94847d7472bfd106a65033e08` | Stand vor dieser README-Aktualisierung; [CI erfolgreich](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/actions/runs/46533571939) |
| Phase L: Skills, Memory, Transfer, Replay | Lokal abgenommen, GitHub-Integration ausstehend | Lokaler Branch `feature/phase-l`, gemeldeter HEAD `d89b85329653571f467b974704531e661fa24970`; kein Bestandteil der oben genannten main-Code-Basis |
| Phase M | Analyse abgeschlossen | Implementierung laut lokalem Audit noch nicht gestartet |
| Phasen N–U | Geplant | Weitere Produkt-, Integrations- und Betriebsarbeiten; die finale Produktionsabnahme ist jetzt Phase U, da AI Marketing Agency als Phase T dazukam |
| Produktionsreife | **Nicht erreicht** | `POST_K_PRODUCT_READINESS_NOT_MET` |
| Laufender Betrieb | Zuletzt lokal gestoppt gemeldet | STOP aktiv, Controller/Supervisor und App-Dienste gestoppt; keine aktuelle Remote-Messung des lokalen Rechners |

**Quellenabgrenzung:** GitHub-Integration und CI wurden am 2. Dezember 2026 direkt geprüft. Angaben zu Phase L, Phase M und den neueren Fehlerbefunden stammen aus dem vom Projektinhaber bereitgestellten lokalen Post-K-/Phase-L-Audit desselben Tages. Die zugehörigen lokalen Dokumentationsänderungen sind noch nicht vollständig auf GitHub integriert. Ältere Repository-Berichte bilden ihren jeweiligen historischen Stand ab.

## Was bereits vorhanden ist

| Funktion | Tatsächlicher Umfang |
|---|---|
| Job-Queue und Recovery | Leases, Heartbeats, Fencing, Wiederholungen und Dead-Letter-Verarbeitung; lokaler Soak dokumentiert |
| Medienverarbeitung | FFmpeg-/Whisper-Pipeline, echte lokale Medienartefakte, Untertitel, Thumbnails und mehrere Seitenverhältnisse |
| Workspace-Isolation | PostgreSQL-RLS, workspacebezogene Transaktionen, negative Isolationstests und Audit-Log |
| Agentenstruktur | Persistierte CEO-/COO-/Department-Struktur, Delegation und validierte Ausgaben; Orchestrierung weiterhin weitgehend deterministisch |
| Integrationen | Lokale Adapter und Verwaltungslogik für OAuth, Token-Refresh/-Widerruf, Multi-Account, MCP/API Anything und Publishing |
| Publishing-Freigaben | Account-/Zielbindung und Prüfsummen; externe Live-Verifikation und weitere Berechtigungshärtung offen |
| Affiliate-Auswertung | Verarbeitung echter importierter Daten; vollständige automatische Conversion-/Einnahmenkette nicht belegt |
| Phase-L-Wissensschicht | **Nur lokal:** versionierte Skills, Evaluationsdaten, Memory, Transfer und Replay als Speicher-/Audit-Schicht; noch kein Laufzeitkonsument |

## Bekannte Grenzen und nächste Arbeiten

Der lokale Audit vom 2. Dezember 2026 meldet vier konkrete Codefehler:

1. **Clipping-Studio:** Frontend und Backend verwenden unterschiedliche API-Verträge; der vollständige Studio-Ablauf funktioniert dadurch nicht.
2. **Qualitätsprüfung:** Bei `/api/quality/evaluate` fehlt die Begrenzung auf erlaubte Dateipfade.
3. **Umsatzzuordnung:** `revenueFeedback()` ordnet Datensätze aufgrund eines fehlenden ID-Feldes als `unattributed` ein.
4. **Verbesserungstasks:** `refreshImprovements()` liest ein anderes Feld als der Produzent liefert und erzeugt keine Tasks.

Weitere offene Punkte:

- STOP wird noch nicht durchgängig von allen Runtime-Pfaden berücksichtigt.
- Free-only ist eine Projektvorgabe, aber noch nicht zentral im Runtime-Gateway erzwungen; vorhandene Cloud-Konfiguration bedeutet keine kostenlose Nutzung.
- Memory-Zugriffsprüfung, K4-Gate und Freigaberollen benötigen Härtung.
- Skills, Memory und Replay müssen in die Agentenausführung eingebunden werden.
- OAuth, Publishing, Analytics und MCP benötigen echte, autorisierte Live-Nachweise.
- Amazon KDP sowie Firecrawl-/AutoClip-/Awesome-Selfhosted-bezogene Erweiterungen sind Roadmap-Themen, keine fertigen Integrationen.
- Gewinn-/Verlustrechnung, belastbare Einnahmenmessung, Betriebs-RPO/RTO und 7-/30-Tage-Dauerbetrieb sind offen.

**Priorität:** Fehler und Runtime-/Berechtigungslücken schließen, Phase L kontrolliert integrieren und danach einen vollständigen Ablauf mit echten autorisierten Konten abnehmen.

## Qualitätssicherung

Die folgenden Zahlen sind dokumentierte Abnahmen, keine bei dieser README-Änderung erneut ausgeführten Tests.

| Prüfung | Phase K, integriert | Phase L, nur lokal gemeldet |
|---|---|---|
| Vitest | 446/446 Tests in 117 Dateien | 474/474 Tests in 123 Dateien |
| Vollständige isolierte QA | 2 erfolgreiche Läufe | 2 erfolgreiche Läufe |
| RLS-Audit | 55 Tabellen, 0 Befunde | 61 Tabellen, 0 Befunde |
| Weitere K-Gates | Typecheck, ESLint, Build und Medienregression erfolgreich; Playwright 9/9, MECE 30/30, Frontend 23/23 | Nicht als main-/CI-Ergebnis zu lesen |

Phase-K-Soak: **6.863 eindeutige Jobs**, davon 6.713 erfolgreich und 150 Dead Letter, keine offenen Jobs. Die 7.556 protokollierten Ereignisse enthalten Wiederholungen/Re-Claims und sind keine 7.556 eindeutigen Jobs. Der 30-Minuten-Test ersetzt keinen 24/7-Nachweis.

Details: [Phase-K-Abnahme](PHASE_K8_ACCEPTANCE.md), [Projektverlauf](docs/autonomous-build/STATE.md).

## Architektur und Stack

Die Weboberfläche spricht mit einer Fastify-API. Workspace-Authentifizierung und Autorisierung schützen die Fachmodule; Workflow-Engine und Job-Queue koordinieren Agenten, Medienverarbeitung und Integrationsadapter. PostgreSQL/Prisma verwalten Zustände, Freigaben und Audit-Daten.

- Node.js **>= 22.23.4**, TypeScript
- Fastify 5, Prisma 7, PostgreSQL, Zod
- Vitest und ESLint; Playwright/Chromium für Browser-Abnahmen
- FFmpeg/FFprobe und Whisper für lokale Medienverarbeitung
- Standardports: Anwendung `:3000`, MECE Control Center `:3031`, Browser Runtime `:3200`

Details: [Architektur](docs/ARCHITECTURE.md), [package.json](package.json), [Betriebshandbuch](docs/operations/RUNBOOK.md).

## Lokaler Einstieg

Voraussetzungen: passende Node-Version, npm und eine erreichbare PostgreSQL-Datenbank. Medien- und Browser-Funktionen benötigen zusätzlich die oben genannten Programme.

```bash
git clone https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os.git
cd ugc-affiliate-creator-clipping-os
cp .env.example .env
```

Vor der Installation `.env` bearbeiten: insbesondere `DATABASE_URL` und ein eigenes zufälliges `SESSION_JWT_SECRET` mit mindestens 32 Zeichen setzen. Für die erste lokale Prüfung Hintergrundausführung und KI-Aufrufe explizit deaktivieren:

```dotenv
AUTOMATION_ENGINE=off
AGENT_AI_MODE=off
AI_MAX_DAILY_REQUESTS_PER_WORKSPACE=0
OLLAMA_MAX_DAILY_REQUESTS_PER_WORKSPACE=0
PUBLISHING_LIVE_ADAPTERS=0
```

Die Vorlage setzt `AUTOMATION_ENGINE=on`; deshalb diese Anpassung vor dem Start vornehmen. STOP allein ist laut aktuellem Audit kein globaler Runtime-Stopp.

Anschließend gegen die vorgesehene lokale Entwicklungsdatenbank installieren und Migrationen anwenden:

```bash
npm ci
npm run db:migrate:deploy
npm run dev
```

`npm ci` erzeugt über das Postinstall-Script den Prisma-Client. Die Migrationen verändern die in `DATABASE_URL` gewählte Datenbank. Für Isolationstests eine Rolle ohne Superuser-/BYPASSRLS-Rechte verwenden.

## Konfiguration

Die vollständige Variablenliste steht in [.env.example](.env.example). Reale Secrets gehören ausschließlich in die lokale Umgebung bzw. den vorgesehenen Credential-Store.

| Variable | Zweck |
|---|---|
| `DATABASE_URL` | PostgreSQL-Verbindung |
| `SESSION_JWT_SECRET` | Mindestens 32 Zeichen; in jeder Umgebung erforderlich |
| `APP_ENV`, `PORT`, `CORS_ORIGIN` | Umgebung, API-Port und erlaubter Frontend-Origin |
| `MECE_DASHBOARD_TOKEN` | Separater Token für das Control Center, mindestens 32 Zeichen |
| `AUTOMATION_ENGINE` | Hintergrundverarbeitung; für die erste Prüfung `off` |
| `AGENT_AI_MODE` | KI-Modus; für die erste Prüfung `off` |
| `AI_MAX_DAILY_REQUESTS_PER_WORKSPACE`, `OLLAMA_MAX_DAILY_REQUESTS_PER_WORKSPACE` | Tageslimits; `0` deaktiviert die jeweiligen Aufrufe |
| `API_INTEGRATIONS_MASTER_KEY` | Separater AES-256-GCM-Schlüssel für Integrations-Credentials; siehe Vorlage |
| `API_INTEGRATIONS_OAUTH_BASE_URL` | Öffentliche Basis-URL für registrierte OAuth-Callbacks |
| `PUBLISHING_LIVE_ADAPTERS` | Live-Adapter standardmäßig deaktiviert (`0`) |
| `BROWSER_RUNTIME_URL`, `BROWSER_RUNTIME_TOKEN` | Anbindung der separaten Browser Runtime |

## Entwicklungsbefehle

| Befehl | Zweck |
|---|---|
| `npm run dev` | Entwicklungsserver |
| `npm run typecheck` | TypeScript-Prüfung |
| `npm run lint` | ESLint |
| `npm run build` | Build einschließlich generiertem Prisma-Client |
| `npm test` | Vitest-Suite |
| `npm run check` | Typecheck, Build und Tests; enthält keinen separaten Lint-Schritt |
| `npm run test:e2e` | Playwright-Abnahme mit Verwaltung fehlender lokaler Dienste |
| `npm run verify:media` | Prüfung der lokalen Medien-Runtime |
| `npm run qa:full` | Isolierte vollständige QA; benötigt die dokumentierte lokale PostgreSQL-/Shell-Umgebung |
| `npm run dev:status` | Status lokaler Dienste |

## Dokumentation und Roadmap

- [Aktueller dokumentierter Status und Historie](docs/autonomous-build/STATE.md)
- [Post-K-Inventar](POST_K_INVENTORY_AUDIT.md)
- [Runtime und Guardrails](AGENT_RUNTIME_GUARDRAILS_AUDIT.md)
- [Integrationsmatrix](INTEGRATION_CAPABILITY_MATRIX.md)
- [Master-Roadmap nach Phase K](MASTER_ROADMAP_POST_K.md)
- [Produktreifebericht](PRODUCT_READINESS_REPORT.md)
- [GitHub-Integrationsplan](GITHUB_INTEGRATION_PLAN_POST_K.md)
- [Betriebshandbuch](docs/operations/RUNBOOK.md)
- [Hinweise für KI-Agenten](AGENTS.md)

Die verlinkten Berichte auf main können älter sein als der hier ausdrücklich als lokal gemeldete Audit-Stand. Diese README integriert keine Phase-L-Implementierung.

## Projektgrundsätze

- Veröffentlichungen benötigen menschliche Freigabe.
- Affiliate-Links, Werbung und synthetische Medien transparent kennzeichnen.
- Nur autorisierte Quellen und Konten verwenden; Plattform- und Partnerprogramm-Regeln beachten.
- Keine erfundenen Bewertungen, Uploads, Einnahmen oder Erfolgskennzahlen.
- Free-only als verbindliches Entwicklungsziel; keine stillen kostenpflichtigen Fallbacks.
- Ein gemeinsamer Runtime-/Queue-/Datenbank-Pfad; Änderungen nachvollziehbar testen und auditieren.

## Lizenz

Siehe [LICENSE](LICENSE).
