# UGC OS · Abschlussroadmap A–Z und Bestandsprüfung

14.12.2026 · [Geprüfter main-Stand 29a35de](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/tree/29a35dedda09a091031f25646b16535adb73d4bb) · Entscheidung **Produktionsfreigabe offen**

**Nächstes Ziel** ist ein reproduzierbarer Durchlauf vom Creator-Briefing über einen freigegebenen Clip bis zur nachvollziehbaren Provision. Zuerst den lokalen Stand sichern und abgleichen, dann die Integrität der Ereignisse und die Wirkung der Agentenregeln prüfen. Eine Veröffentlichung ist dafür nicht erforderlich.

## Reichweite und Quellen

[Phasenhistorie](docs/autonomous-build/STATE.md) und [Masterplan](MASTER_ROADMAP.md) bestimmen A–K. Der [Fachplan L–T](MASTER_ROADMAP_POST_K.md) bleibt für Teilaufgaben und Abhängigkeiten maßgeblich. U–Z sind hier vorgeschlagene Betriebszyklen nach T. Sie verändern keine bestehende Freigabe. Buchstaben anderer Arbeitspakete wie „I – GitHub Integration Readiness“ sind keine Umbenennung der Produktphasen.

Der ursprüngliche lokale Arbeitsbaum einschließlich unversionierter Dateien und der gemeldeten Sicherung vom 12.12. war nicht eingebunden. Lokal geprüft wurden GitHub-Kopien von src/{index,jobs,affiliate,workflows,orchestration}.ts, public/{index.html,dashboard.js} und prisma/schema.prisma. Zusätzlich wurden Projektberichte, Paketbefehle, CI-Konfiguration und PR-Stand ausgewertet. Das ist eine phasenübergreifende Stichprobe. Lokale Differenzen, Gesamtsuite, Datenbank, externe Konten und laufende Deployments bleiben ungeprüft.

| Beleg | Ergebnis und Grenze |
|---|---|
| [API](src/index.ts) und [Schema](prisma/schema.prisma) | 285 direkt am Zeilenanfang deklarierte app.get/post/put/patch/delete-Aufrufe mit '/api' als Präfix und 68 Modelle. Umfang, keine Aussage über erfolgreiche Requests. |
| Node 24.24 | Fünf TS-Dateien nach stripTypeScriptTypes mit node --input-type=module --check und dashboard.js direkt syntaktisch gültig. Kein Typecheck. |
| [Affiliate-Logik](src/affiliate.ts) | 9/9 eigene Einzelprüfungen bestanden. Fehlende und negative Provision ergeben null, 0 und 125 bleiben erhalten. Freigabe und anschließende Zahlung funktionieren. Direkte Zahlung aus pending, erneute Zahlung und Ablehnung nach Zahlung werden abgewiesen. Keine DB-Aufrufe. |
| [GitHub Actions](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/actions) | Abfrage für den geprüften Merge-SHA lieferte keine Runs. CI-Status unbekannt. Historische Testzahlen gelten nur für damalige Stände. |
| [README](README.md) und [Fortschritt](PROGRESS.json) | README führt #152 als Draft. [#152](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/152) ist geschlossen, [#155](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/155) für Conversions in main. Click-Code separat vorhanden. PROGRESS nennt einen älteren L-Branch. Einziger offener PR bei Abfrage war [#143](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/143) zur zweiten Produktion. |

## Risikobefund O.9 · vor Umsatzabnahme beheben

[Click](src/index.ts#L560), [Conversion](src/index.ts#L679) und [Abfrage](src/index.ts#L1223) kürzen externalEventId nach trim auf 200 Zeichen. [Beide Tabellen](prisma/schema.prisma#L395) verlangen eindeutige Schlüssel je Workspace. Auch der Click-Idempotenzschlüssel wird gekürzt, während der Conversion-Pfad Überlänge zurückweist. Ein Datenverlust im Betrieb ist nicht belegt.

**Regressionstest** in isolierter Testdatenbank mit zwei IDs aus je 200 gleichen Zeichen plus A bzw. B. Beide dürfen nie still als dasselbe Ereignis zählen. Vorschlag für alle Schreib- und Suchpfade ist HTTP 400 bei Überlänge. 199 und 200 Zeichen akzeptieren, 201 zurückweisen, bei Ablehnung keine Zeile anlegen. Gleichzeitige identische Wiederholungen ergeben genau eine Zeile, widersprüchliche Daten einen Konflikt. Gleiche ID in einem zweiten Workspace unabhängig testen. Bereits gekürzte Werte nur anhand der Originalquelle abgleichen.

## Bestand und Abnahme A–T

„Historisch“ bezeichnet einen früheren Bericht. „Teilweise“ bedeutet, dass Bausteine vorhanden sind und die vollständige Abnahme aussteht. „Offen“ bezeichnet fehlende Nachweise und erlaubt keinen Rückschluss auf nicht zugänglichen lokalen Code.

| Phase | Was vorliegt | Was für die Abnahme fehlt |
|---|---|---|
| A · Bestand | Historisch dokumentierter Checkpoint und Secret-Scan | Lokale HEADs, Index, Arbeitskopie und neue Dateien mit Sicherung und main abgleichen. Wiederherstellung in separatem Verzeichnis prüfen. |
| B · Isolation und Modelle | Historischer RLS-Test mit Anwendungsrolle und Modellliste. Workspace und Membership im Schema | Zwei Mandanten mit Nicht-Admin-Rolle gegentesten. Unzulässiges Modell und ausgeschöpftes Budget müssen Aufrufe verhindern. |
| C · Kernabläufe | Orchestrierung, Jobs und Workflows im Code. Discovery und Transkription dokumentiert | Eine Job-ID vom Auftrag bis zum Transkript verfolgen. Retry nach Abbruch ohne Doppelauftrag belegen. |
| D · Lokaler Betrieb | Frühere FFmpeg-, Whisper- und RLS-Prüfungen | Frische Installation, Migration, Medienlauf, Neustart und Wiederaufnahme mit Prüfsummen wiederholen. |
| E · Funktionale Abnahme | Adapter, UI-Verträge und Stabilitätsreparatur historisch dokumentiert | Zwei unabhängige Testläufe, einschließlich abgelaufener Sitzung und deaktivierter Live-Adapter. |
| F · API-Zentrale | Integration über #28 dokumentiert. ApiConnection, OAuthAuthorization und Integrationsansicht vorhanden | Verbindung, Widerruf, Ablauf und Fehleranzeige je Anbieter prüfen. Keine Zugangsdaten im Browserprotokoll. |
| G · Discovery und Clips | DiscoveryCandidate, MediaSource, QualityReport und Clip-Routen vorhanden | Erlaubte Quelle bis zum geprüften Export mit Transkript, Zeitmarken und Datei-Hash durchspielen. |
| H · Publishing und Affiliate | PublishingSchedule, Click, Conversion und Payout-Routen vorhanden | Sandbox-Veröffentlichung mit Freigabe und Widerruf prüfen. Konto, Beitrag, Klick und Conversion eindeutig verknüpfen. |
| I · Selbstheilung | RecoveryRun, ImprovementTask und SandboxRun vorhanden | Fehler simulieren, begrenzten Wiederanlauf, Eskalation und Rücknahme ohne eigenmächtigen Rollout nachweisen. |
| J · Dauerbetrieb | Technische Abnahme historisch dokumentiert. Job- und Orchestrierungslogik vorhanden | Worker-Ausfall und STOP während eines Jobs testen. Kein Doppelstart nach Wiederanlauf. Laufzeitprotokoll sichern. |
| K · Produktionsreife | K.1/K.2 technisch dokumentiert. K.3–K.8 lokal gemeldet, produktiv offen | K.3–K.8 einzeln mit Umgebung, SHA, Datum und Ergebnis belegen. Externe Konten, Betrieb und Rückfallverfahren separat abnehmen. |
| L · Skills und Wissen | SkillVersion, SkillEvaluation, EnterpriseMemory und DecisionReplay in main. L.0–L.8 historisch lokal gemeldet | L.9 mit zwei Skill-Versionen am selben Auftrag prüfen. ACL, STOP und Kostenlimit erzwingen. L.10 per Dateivergleich mit lokalem Stand abschließen. |
| M · Creator und Marken | Creator, Brand und Campaign vorhanden. [M-Plan](PHASE_M_IMPLEMENTATION_PLAN.md) beschreibt den Ausbau | M.1–M.7 einzeln abgleichen. Briefing, Rechte, Leistung, Freigabe und Abrechnung an einer Kampagne demonstrieren. |
| N · Creative Studio | Teilweise. #150 liefert Clip-Nachweise, #151/#153 Rechtebindung. #143 gesondert offen | Upload bis Export über UI und API prüfen. Widerruf muss abgeleitete Exporte sperren. Audio, Untertitel und Hochformat visuell abnehmen. |
| O · Finanzen | Teilweise. #155, Attribution, Evidence und Payout vorhanden | ID-Grenzen reparieren. Umsatz, Provision, Kosten, Storno und Auszahlung getrennt je Währung mit Quelldaten abstimmen. |
| P · Ressourcen | Kapazitätslogik im Fachplan referenziert | CPU, RAM, Modelllatenz und Warteschlange unter Last messen. Bei Limit pausieren, keinen bezahlten Ersatz starten. |
| Q · Mobile Steuerung | [Cockpit](public/index.html) mit sechs Gruppen, Mobilnavigation und STOP-Anzeige. [Dashboard](public/dashboard.js) behandelt unbekannten Zustand | [Designvorgabe](docs/design/OWNER_COCKPIT.md) auf Mobilgerät und Desktop vergleichen. Rollen, Offline-Zustand, Freigabe, Update und Rücknahme testen. |
| R · Amazon KDP | Fachplan vorhanden. Kein eigenes Buch- oder Royalty-Modell im geprüften Schema erkennbar | Rechtegeprüftes Testbuch mit Cover, Innenteil und Metadaten exportieren. Zugang, zulässigen Einreichungsweg und Royalty-Abgleich belegen. |
| S · Bereichsübergreifende Steuerung | Department und DelegationRecord als Grundlage | UGC, Clipping, Creator und KDP unter gemeinsamem Budget testen. Ein Erlös darf nur einmal in die Gesamtsumme eingehen. |
| T · Produktionsabnahme | Offen. Frühere K/L-Berichte decken den aktuellen Stand nicht ab | Alle Pflichtprüfungen am selben Release-Kandidaten, Wiederherstellung, 7-/30-Tage-Dauerlauf gemäß Fachplan, dokumentierte Owner-Entscheidung. |

## Ausführungsreihenfolge bis T

1. **P0 · Repository und QA, A–F/K/L.10.** Im Originalverzeichnis git status --short --branch, git rev-parse HEAD, git remote -v (Zugangsdaten schwärzen), git worktree list, git diff --stat, git diff --cached --stat und git ls-files --others --exclude-standard erfassen. Vor Änderungen Sicherung und Manifest in separatem Verzeichnis verifizieren. Nach git fetch origin mit git rev-list --left-right --count HEAD...origin/main und git diff --name-status HEAD origin/main vergleichen. Jede lokale Differenz als übernehmen, bereits enthalten oder separat prüfen klassifizieren. Kein Reset oder Clean. Ergebnis ist eine Liste je Pfad und SHA einschließlich der unversionierten Dateien.
2. **P0 · Backend und Daten.** O.9-Grenztest zuerst. Dann in isolierter Umgebung mit Test-PostgreSQL nach [CI](.github/workflows/ci.yml) Abhängigkeiten und Migrationen vorbereiten. npm run check, npm run lint, npm run test:e2e und npm run verify:media protokollieren. STOP, RLS, Job-Wiederholung und Berechtigungen müssen auch im Fehlerfall greifen. README und Fortschritt anschließend auf belegte Stände bringen.
3. **P1 · Agenten und Betrieb, I/J/L/P/Q.** Einen begrenzten Agentenauftrag mit Skill-Version, Modell, Budget, Laufzeit, Entscheidung und Audit-ID protokollieren. STOP vor und während der Ausführung prüfen. Erst nach L.9/L.10 und den einschlägigen K-Gates die Fachmodule erweitern.
4. **P1 · Produktteam, G/H/M/N/O.** Ein Test-Briefing, drei Hook-Varianten, ein freigegebener Clip, ein Sandbox-Post und ein synthetischer Kauf. Durchgängige IDs, Rechte, Export-Hash und Abrechnung sichern. Testumsatz aus echten Berichten ausschließen. #143 separat auf Bild, Ton und Lesbarkeit prüfen.
5. **P2 · Fachbereiche, R/S.** Nach P und L das KDP-Testpaket prüfen. Erst mit belastbaren Einzelabrechnungen M/N/O/R zusammenführen. Summen und Ressourcenlimits gegen die vier Einzelbereiche abgleichen.
6. **P3 · Betrieb und Owner, K/T.** Deployment-Kandidat und Rückfallversion festhalten. Externe Freigaben, Monitoring, Restore und Dauerläufe belegen. Bei offenen Pflichtpunkten bleibt die Freigabe offen. Dieser Plan löst keine externen Aktionen aus.

Pro Prüfung festhalten — Phase, Commit, Umgebung, Testdaten, Soll, Ist, Beleglink, verantwortliche Rolle, Datum und Restblocker. Bei fehlendem Zugang den betroffenen Test als blockiert führen. Alte Ergebnisse bei geändertem Code neu prüfen.

## U–Z · vorgeschlagener Betrieb nach T

| Phase | Ausgangspunkt | Messbarer Abschluss je Zyklus |
|---|---|---|
| U · Kontrollierter Start | T freigegeben | Einen Workspace begrenzt starten und Rückfall auf die vorige Version nachweisen. |
| V · Betriebsüberwachung | U stabil | Alarm für ausgefallenen Worker auslösen, Empfang und Wiederherstellungszeit dokumentieren. |
| W · Wirtschaftlichkeit | O und reale Abrechnung verfügbar | Monatsabschluss mit Anbieterbelegen abstimmen und jede Differenz erklären. |
| X · Experimente | N und O liefern vergleichbare Varianten | Hook-Test mit vorher festgelegter Zielgröße, Stichprobe und Abbruchregel auswerten. Bei zu wenig Daten keinen Gewinner wählen. |
| Y · Skalierung | V und W belastbar | Last stufenweise erhöhen und bei vorab vereinbarten Kosten- oder Latenzgrenzen zurückschalten. |
| Z · Revisionsabschluss | Ergebnisse U–Y | Release, Prüfsummen, Wiederherstellungstest und offene Risiken archivieren. Folgezyklus mit verantwortlichen Rollen festlegen. |
