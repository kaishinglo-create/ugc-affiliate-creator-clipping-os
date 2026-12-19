# UGC OS

**Status: Entwicklung / lokale Abnahme · STOP aktiv (zuletzt lokal gemeldet) · keine Produktionsfreigabe.**

**Historische Vercel-Preview (nicht aktuell funktional verifiziert):** [UGC OS öffnen](https://ugc-affiliate-creator-clipping-3wohwjykg.vercel.app)

**Projektprinzipien:** Local-first, ausschließlich kostenlose Angebote, menschliche Freigabe vor Veröffentlichung, mandantenbezogene Zugriffstrennung und nachvollziehbare Agentenaktionen. UGC OS umfasst kein Trading und ist unabhängig von anderen Projekten.

**UGC Affiliate Creator Clipping OS** ist eine lokal ausgerichtete Plattform für Content-Produktion und Erlösauswertung. Sie verbindet vier Arbeitsbereiche mit einer gemeinsamen Job-Queue, Medienverarbeitung und Freigabe. Ein Creator kann damit beispielsweise aus einem langen Video mehrere Kurzclips erstellen, sie für verschiedene Kanäle aufbereiten und nach der Veröffentlichung die importierten Leistungsdaten auswerten.

## Vier Arbeitsbereiche

| Bereich | Workflow | Entwicklungsstand |
| --- | --- | --- |
| **UGC Affiliate** | Angebote und Zielgruppen recherchieren → Kampagnen und Inhalte vorbereiten → Zielkonto und Affiliate-Links prüfen → Ergebnisse auswerten | Importierte Affiliate-Daten werden verarbeitet. Die durchgängige automatische Zuordnung von Conversions und Einnahmen ist offen. |
| **Creator Revenue** | Kanäle und Marken verwalten → Content planen → Beiträge zur Freigabe vorlegen → Kennzahlen und Erlöse auswerten | Für Multi-Account-Verwaltung und Publishing gibt es lokale Adapter. Autorisierte Live-Nachweise für Publishing, Analytics und Erlöszuordnung stehen aus. |
| **Clipping** | Quellvideo importieren → transkribieren → Ausschnitte auswählen → Untertitel, Thumbnails und Formatvarianten erzeugen → exportieren | Die lokale FFmpeg-/Whisper-Pipeline erzeugt Medienartefakte. N.8 und N.10 wurden durch integrierte Integritäts- und Rechteprüfungen erweitert; die durchgängige Abnahme steht aus. |
| **Amazon KDP** | Nische und Zielgruppe recherchieren → Manuskript und Cover erstellen → Qualität prüfen → Druckpaket vorbereiten → Veröffentlichung freigeben | Ziel-Workflow; die vollständige lokale E2E-Abnahme und integrierte KDP-Veröffentlichung stehen aus. |

## So arbeitet das System

1. **Auftrag erfassen.** Der gewählte Arbeitsbereich legt Aufgaben und Ergebnisse fest. Die gespeicherte CEO-/COO-/Abteilungsstruktur unterstützt die Delegation und prüft Agentenausgaben. Der Ablauf folgt überwiegend festen Regeln.
2. **Aufgaben ausführen.** Die Job-Queue nutzt Leases und Heartbeats. Fehlgeschlagene Aufgaben können erneut versucht werden. Dauerhafte Fehler landen in der Dead-Letter-Queue.
3. **Ergebnisse prüfen.** Je nach Auftrag entstehen Skripte, Medienartefakte oder Auswertungen. Beim Publishing binden Zielkonto und Prüfsumme die Freigabe an den konkreten Auftrag.
4. **Ergebnisse nachvollziehen.** PostgreSQL Row-Level Security, workspacebezogene Transaktionen und ein Audit-Log unterstützen Zugriffstrennung und Nachvollziehbarkeit. OAuth-, MCP- und API-Anything-Adapter verwalten externe Anbindungen.


## Geplante Erweiterung: UGC Autonomous AI

Das UGC OS soll einen Grok-Bot-inspirierten persönlichen KI-Assistenten direkt in die bestehende Plattform integrieren. Ziel sind eigenständige Planung, CEO-/COO-Delegation, persistentes Gedächtnis und Skills, isolierte Computer- und Browserarbeit, proaktive Hintergrundaufgaben, Benachrichtigungen und kontrolliertes Lernen über alle vier Arbeitsbereiche. Die bestehende Queue, Datenbank, MCP/API-Anbindungen und Freigaben werden wiederverwendet.

**Status: geplant, nicht implementiert oder abgenommen.** Zuerst werden STOP, Rollen, Memory-ACL und Free-only-Budgets konsolidiert. Externe Aktionen bleiben an Berechtigungen, Plattformregeln und erforderliche menschliche Freigaben gebunden; keine bezahlten Fallbacks. Details und Abnahmekriterien: [Master-Roadmap nach Phase K](MASTER_ROADMAP_POST_K.md#erweiterung-2026-12-07--ugc-autonomous-ai-grok-bot-inspiriert).

## Entwicklungsstand und Nachweise

**Stand: 19. Dezember 2026.**

- **GitHub:** vor diesem reinen Dokumentationsupdate geprüfte Main-Basis: `f5025c57ac068ea0a77720d1382e4be44bf04e7d`; die zugehörige Push-CI meldete Erfolg.
- **Lokale Entwicklung:** MASTER-11 Continuation 27 laut Arbeitsbericht; offene Änderungen aus mehreren Worktrees sind noch nicht vollständig mit GitHub abgeglichen.
- **Abnahme:** MASTER-11 ist PARTIAL; MASTER-12 noch nicht gestartet. Keine Produktionsfreigabe.

### Auf GitHub verifizierte Integrationen

| Bereich | GitHub-Stand | Abnahmegrenze |
| --- | --- | --- |
| STOP | [#144](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/144) gemergt: Fail-closed bei nicht lesbarem STOP-Pfad | Durchgängige Anwendung aller Runtime-Gates offen |
| Auth | [#146](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/146) gemergt: Session-Store-Ausfälle als HTTP 503 | Vollständige Browser-Abnahme offen |
| Jobs | [#147](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/147) und [#149](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/149) gemergt: Idempotenz-Race und Workspace-Referenztests | Vollständige Integrationsabnahme offen |
| Medien / N.8–N.10 | [#142](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/142), [#150](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/150), [#151](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/151), [#153](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/153) gemergt: Pfadcontainment, SHA256, Herkunfts- und Rechteintegrität | Durchgängige Medien- und Release-Abnahme offen |
| Affiliate / O.9 | [#152](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/152) gemergt: Deduplizierung konkurrierender Click-Ingestion | Vollständige Conversion- und Revenue-Attribution offen |
| Datenbank-Upgrade | [#160](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/160) gemergt: historisches PostgreSQL-Upgrade-/Restore-Fixture | Aktueller vollständiger Restore separat nachzuweisen |
| AuditEvent | [#161](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/161) gemergt: RLS-Enforcement | Lokale Berechtigungs- und Crash-Gap-Abnahme noch offen |
| Production Engine | [#143](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/143) offen (Draft): zweite Videoproduktion im Hochformat | Nicht in main integriert |
| HyperFrames | [#164](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/164) offen (Draft): HF-01/HF-02 Security-Audit und gehärtetes Runtime-Gerüst | Keine kanonische Integration oder Produktionsfreigabe |

### Lokaler Master-Arbeitsstand (noch nicht vollständig GitHub-verifiziert)

Die folgenden Ergebnisse stammen aus lokalen Arbeitsberichten und sind keine Aussage über den Inhalt von `main`.

| Arbeitspaket | Gemeldeter Stand | Nächster Nachweis |
| --- | --- | --- |
| MASTER-04 bis MASTER-10 | Im Master-Countdown abgeschlossen geführt | Bei der kanonischen Integration Nachweise auf Gültigkeit prüfen |
| MASTER-11 | PARTIAL / Continuation 27 | Offene technische Pflicht-Gates schließen |
| Smart Setup | Isolierter Kandidat im lokalen Handoff als verifiziert akzeptiert | Kanonische Integration nach akzeptiertem MASTER-Gesamtstand |
| MASTER-12 | NOT_STARTED | Finale Gesamtintegration und Abnahme |

Gemeldete historische lokale Regression: 19/19 Testgruppen bestanden, Typecheck, Build, Prisma-Validate und JS-Syntax erfolgreich, 84/84 Migrationen sowie Budget-Race- und Media-Contract-Tests bestanden. Diese Nachweise gelten für den jeweiligen geprüften Stand und ersetzen keine Tests des finalen Integrationscommits.

**Aktuelle MASTER-11-Blockaden (Continuation 27):**

- MediaReservation-Migration (O1): genehmigt, aber mangels legitimem Ausführungskontext nicht angewendet.
- AuditEvent-EXECUTE-Grants (O2): genehmigt, aber nicht angewendet; letzte lokale RLS-AuditEvent-Regression 5 bestanden / 3 fehlgeschlagen.
- Externes Backup (O3): genehmigt, Zielmedium nicht verfügbar; Backup und Restore nicht verifiziert.
- Browser-Smoke: fehlgeschlagen; Profilstatus nach Registrierung inkonsistent.
- Audit-Crash-Gap, MT-044, INT-05, E2E aller vier Geschäftsbereiche und vollständige Browser-/PWA-Abnahme: offen oder teilweise verifiziert.
- T-PROD: gesondertes Owner-Gate bleibt blockiert.
- STOP wurde lokal erneut als aktiv gemeldet. Keine Freigabe zur Live-Ausführung.

### Local ↔ GitHub: kanonischer Entwicklungsstand

**MASTER-SYNC-001: geplant / noch nicht als abgeschlossen nachgewiesen.** Ziel ist, alle relevanten lokalen Branches, Worktrees, Stashes und uncommitteten Projektänderungen nach Secret- und Konfliktprüfung auf GitHub zu sichern und kontrolliert zu einem kanonischen Integrationsbranch zusammenzuführen. Lokale und entfernte Commit- und Tree-Hashes müssen übereinstimmen.

Zugangsdaten, personenbezogene Daten, lokale Datenbanken, private Medien, Abhängigkeitencaches und sensible Logs bleiben außerhalb des Git-Verlaufs. Keine Force-Pushes, historischen Blind-Merges oder Deployment-Aktivierungen. Abweichende bzw. nicht kompatible Implementierungen werden separat gesichert und dokumentiert. Ein finaler Merge nach main benötigt die vorgesehene Owner-Freigabe.

**Master-Countdown:** 7 von 9 regulären Arbeitspaketen abgeschlossen geführt; 2 verbleiben (MASTER-11 und MASTER-12). MASTER-SYNC-001 und Continuations sind Zusatzaufträge und reduzieren den Countdown nicht automatisch.

**CI und Runtime:** Aktuelle Ergebnisse unter [GitHub Actions](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/actions). Eine erfolgreiche CI oder ein GitHub-Push ist weder eine Live-Funktionsprüfung noch eine Produktionsfreigabe. Automatische Deployments bleiben gesperrt: für die vier UGC-Render-Dienste wurde Auto-Deploy am 19. Dezember 2026 als ausgeschaltet bestätigt. Für Vercel wurde zuletzt ein deaktivierter Build-Schritt gemeldet; die aktuelle Einstellung war über die Projektabfrage nicht sichtbar.

## Roadmap

Die [Roadmap-Konsolidierung #141](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/141) und die [Audio-Roadmap #140](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/140) sind integriert. Die [Master-Roadmap L–T](MASTER_ROADMAP_POST_K.md) bleibt die fachliche Referenz; historische Statusangaben sind von aktuellen GitHub-Nachweisen zu unterscheiden.

### UGC AI Audio Engine (N.11–N.18)

Geplant ist die Evaluation von music-cli für Musik, TTS und Soundeffekte, FFmpeg-Mixing, Audio-Asset-Library, Cockpit und Agenten-Skills. Lizenzprüfung, lokale Eignung und End-to-End-Abnahme sind Voraussetzungen. **PLANNED / NOT_VERIFIED**: Die Integration von #140 ist eine Dokumentationsänderung, keine installierte oder freigegebene Audio-Engine. Bestehende Queue, RLS, STOP, Approval und Free-only-Grenzen gelten auch hier.

### Nächste Schritte

1. MASTER-SYNC-001: Entwicklungsstände sicher inventarisieren, sichern und konsolidieren.
2. MASTER-11 Continuation 28: unabhängige P0-Reparaturen und ausstehende Abnahmen durchführen.
3. MASTER-12 erst nach ausreichender MASTER-11-Abnahme starten; Smart Setup und weitere Kandidaten kontrolliert integrieren.
4. Nach Owner-Freigabe den finalen Main-Merge und lokalen/entfernten Synchronisierungsnachweis durchführen.

Weitere fachliche Roadmap:

| Priorität | Was noch zu erledigen ist |
| --- | --- |
| **Lokale Abläufe stabilisieren** | N.8/N.9/N.10 fachlich abnehmen, Clipping-End-to-End-Vertrag prüfen, O.9 abschließen und Verbesserungstasks verifizieren. |
| **Betriebsgrenzen absichern** | Integrierte STOP-/Auth-/RLS-Fixes durchgängig abnehmen, Freigaberollen und Memory-Zugriffe härten und die Free-only-Vorgabe zentral durchsetzen. |
| **Integrationen abnehmen** | OAuth, Token-Lebenszyklus, kontoübergreifende Isolation, Publishing, Analytics und MCP mit autorisierten Konten prüfen. |
| **Agentenwissen nutzbar machen** | Die lokal dokumentierte Wissensschicht mit versionierten Skills, Memory, Transfer und Replay in die Agentenausführung einbinden. |
| **Arbeitsbereiche ausbauen** | KDP integrieren. Firecrawl, AutoClip und passende Werkzeuge aus Awesome Selfhosted für Recherche und Medienverarbeitung evaluieren. |

Der lokale Audit vom 2. Dezember 2026 ist die historische Ausgangsbasis; aktuelle lokale Berichte und GitHub-Nachweise sind in der obigen Statusübersicht getrennt aufgeführt. Den GitHub-Prüfstatus zeigen die [Actions](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/actions). Laufende Änderungen lassen sich in den [Pull Requests](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pulls) verfolgen.

## Owner Cockpit – verbindliche Designvorgabe

Für sämtliche Frontend-Arbeiten gilt [Owner Cockpit Design](docs/design/OWNER_COCKPIT.md). Die vom Owner freigegebenen dunkel-violetten Referenzbilder sind das visuelle Ziel; sechs Hauptgruppen mit Detailansichten, Ausnahmepriorisierung, Truth Layer und permanente STOP-/Workspace-Anzeige bleiben verbindlich. OpenCode muss vor Änderungen den lokalen Stand prüfen, bestehende Funktionen erhalten und die visuellen sowie funktionalen Abnahmekriterien nachweisen. Die beiden PNG-Referenzen sind in der Designvorgabe verlinkt. Keine Produktionsfreigabe oder Änderung bestehender Phase-Gates.
