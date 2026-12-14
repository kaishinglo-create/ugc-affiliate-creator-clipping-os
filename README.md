# UGC OS

**Vercel-Preview (Live-Funktion nicht verifiziert):** [UGC OS öffnen](https://ugc-affiliate-creator-clipping-3wohwjykg.vercel.app)

**UGC Affiliate Creator Clipping OS** ist eine lokal ausgerichtete Plattform für Content-Produktion und Erlösauswertung. Sie verbindet vier Arbeitsbereiche mit einer gemeinsamen Job-Queue, Medienverarbeitung und Freigabe. Ein Creator kann damit beispielsweise aus einem langen Video mehrere Kurzclips erstellen, sie für verschiedene Kanäle aufbereiten und nach der Veröffentlichung die importierten Leistungsdaten auswerten.

## Vier Arbeitsbereiche

| Bereich | Workflow | Entwicklungsstand |
| --- | --- | --- |
| **UGC Affiliate** | Angebote und Zielgruppen recherchieren → Kampagnen und Inhalte vorbereiten → Zielkonto und Affiliate-Links prüfen → Ergebnisse auswerten | Importierte Affiliate-Daten werden verarbeitet. Die durchgängige automatische Zuordnung von Conversions und Einnahmen ist offen. |
| **Creator Revenue** | Kanäle und Marken verwalten → Content planen → Beiträge zur Freigabe vorlegen → Kennzahlen und Erlöse auswerten | Für Multi-Account-Verwaltung und Publishing gibt es lokale Adapter. Autorisierte Live-Nachweise für Publishing, Analytics und Erlöszuordnung stehen aus. |
| **Clipping** | Quellvideo importieren → transkribieren → Ausschnitte auswählen → Untertitel, Thumbnails und Formatvarianten erzeugen → exportieren | Die lokale FFmpeg-/Whisper-Pipeline erzeugt Medienartefakte. N.8 und N.10 wurden durch integrierte Integritäts- und Rechteprüfungen erweitert; die durchgängige Abnahme steht aus. |
| **Amazon KDP** | Nische und Zielgruppe recherchieren → Manuskript und Cover erstellen → Qualität prüfen → Druckpaket vorbereiten → Veröffentlichung freigeben | Geplanter Arbeitsbereich. Eine integrierte KDP-Veröffentlichung steht aus. |

## So arbeitet das System

1. **Auftrag erfassen.** Der gewählte Arbeitsbereich legt Aufgaben und Ergebnisse fest. Die gespeicherte CEO-/COO-/Abteilungsstruktur unterstützt die Delegation und prüft Agentenausgaben. Der Ablauf folgt überwiegend festen Regeln.
2. **Aufgaben ausführen.** Die Job-Queue nutzt Leases und Heartbeats. Fehlgeschlagene Aufgaben können erneut versucht werden. Dauerhafte Fehler landen in der Dead-Letter-Queue.
3. **Ergebnisse prüfen.** Je nach Auftrag entstehen Skripte, Medienartefakte oder Auswertungen. Beim Publishing binden Zielkonto und Prüfsumme die Freigabe an den konkreten Auftrag.
4. **Ergebnisse nachvollziehen.** PostgreSQL Row-Level Security, workspacebezogene Transaktionen und ein Audit-Log unterstützen Zugriffstrennung und Nachvollziehbarkeit. OAuth-, MCP- und API-Anything-Adapter verwalten externe Anbindungen.


## Geplante Erweiterung: UGC Autonomous AI

Das UGC OS soll einen Grok-Bot-inspirierten persönlichen KI-Assistenten direkt in die bestehende Plattform integrieren. Ziel sind eigenständige Planung, CEO-/COO-Delegation, persistentes Gedächtnis und Skills, isolierte Computer- und Browserarbeit, proaktive Hintergrundaufgaben, Benachrichtigungen und kontrolliertes Lernen über alle vier Arbeitsbereiche. Die bestehende Queue, Datenbank, MCP/API-Anbindungen und Freigaben werden wiederverwendet.

**Status: geplant, nicht implementiert oder abgenommen.** Zuerst werden STOP, Rollen, Memory-ACL und Free-only-Budgets konsolidiert. Externe Aktionen bleiben an Berechtigungen, Plattformregeln und erforderliche menschliche Freigaben gebunden; keine bezahlten Fallbacks. Details und Abnahmekriterien: [Master-Roadmap nach Phase K](MASTER_ROADMAP_POST_K.md#erweiterung-2026-12-07--ugc-autonomous-ai-grok-bot-inspiriert).

## Entwicklungsstand und Nachweise

Stand: **14. Dezember 2026** · GitHub-Basis: `7a4fb201e093700f892616978f8bc3b04e72d282`.

| Bereich | GitHub-Stand | Abnahmegrenze |
| --- | --- | --- |
| STOP | [#144](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/144) integriert: Dateisystemfehler führen zu Fail-closed | Durchgängige Runtime-Wirkung offen |
| Auth | [#146](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/146) integriert: Session-Store-Ausfälle als HTTP 503, keine Session-Ausgabe bei fehlgeschlagener Persistenz | Autorisierte Live-Abnahme offen |
| RLS / Jobs | [#149](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/149) integriert: erweiterte Workspace-Referenztests | Keine vollständige RLS-Gesamtabnahme |
| N.9 Pfadcontainment | [#142](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/142) integriert: umgeleitete Workspace-Wurzeln werden abgelehnt | Kein Nachweis aller Pfad- und TOCTOU-Fälle |
| N.8 Clipping | [#150](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/150) integriert: echte SHA256-, Größen- und Pfadnachweise für abgeleitete Medien | UI/API bis Quality Gate noch vollständig abzunehmen |
| N.10 Rechte | [#151](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/151) und [#153](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/153) integriert: SHA-gebundene Rechte-Manifeste, tatsächlicher Datei-Hash, Herkunftskette und Release-Bindung | Fachliche und produktive Abnahme offen |
| O.9 Attribution | [#152](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/152) Draft: Deduplizierung bei konkurrierender Click-Ingestion | Noch nicht integriert; vollständige Conversion- und Revenue-Attribution offen |

**CI:** Zum Prüfzeitpunkt lief die [Main-CI](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/actions/runs/49307037036) noch. Für den O.9-Draft (`bd7984929ce684dd725efc03bd3168b3942c9748`) waren [CI](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/actions/runs/49301603461) und [Phase J](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/actions/runs/49301603446) erfolgreich. Der aktuelle Stand ist unter [GitHub Actions](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/actions) einsehbar.

**Runtime:** GitHub-Integration und CI sind keine Produktionsfreigabe. Die funktionale Gesundheit von Produktionsbackend, Browser-Runtime, Staging, ClipForge und Vercel ist für diesen Dokumentationsstand nicht verifiziert. Keine Aussage über aktuell ausgerollte Sicherheitsfixes ohne autorisierte Deployment- und Funktionsnachweise.

## Roadmap

Die [Roadmap-Konsolidierung #141](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/141) und die [Audio-Roadmap #140](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pull/140) sind integriert. Die [Master-Roadmap L–T](MASTER_ROADMAP_POST_K.md) bleibt die fachliche Referenz; historische Statusangaben sind von aktuellen GitHub-Nachweisen zu unterscheiden.

### UGC AI Audio Engine (N.11–N.18)

Geplant ist die Evaluation von music-cli für Musik, TTS und Soundeffekte, FFmpeg-Mixing, Audio-Asset-Library, Cockpit und Agenten-Skills. Lizenzprüfung, lokale Eignung und End-to-End-Abnahme sind Voraussetzungen. **PLANNED / NOT_VERIFIED**: Die Integration von #140 ist eine Dokumentationsänderung, keine installierte oder freigegebene Audio-Engine. Bestehende Queue, RLS, STOP, Approval und Free-only-Grenzen gelten auch hier.

### Nächste Schritte

| Priorität | Was noch zu erledigen ist |
| --- | --- |
| **Lokale Abläufe stabilisieren** | N.8/N.9/N.10 fachlich abnehmen, Clipping-End-to-End-Vertrag prüfen, O.9 abschließen und Verbesserungstasks verifizieren. |
| **Betriebsgrenzen absichern** | Integrierte STOP-/Auth-/RLS-Fixes durchgängig abnehmen, Freigaberollen und Memory-Zugriffe härten und die Free-only-Vorgabe zentral durchsetzen. |
| **Integrationen abnehmen** | OAuth, Token-Lebenszyklus, kontoübergreifende Isolation, Publishing, Analytics und MCP mit autorisierten Konten prüfen. |
| **Agentenwissen nutzbar machen** | Die lokal dokumentierte Wissensschicht mit versionierten Skills, Memory, Transfer und Replay in die Agentenausführung einbinden. |
| **Arbeitsbereiche ausbauen** | KDP integrieren. Firecrawl, AutoClip und passende Werkzeuge aus Awesome Selfhosted für Recherche und Medienverarbeitung evaluieren. |

Der lokale Audit vom 2. Dezember 2026 ist die historische Ausgangsbasis; die obige Statusübersicht ergänzt die am 14. Dezember geprüften GitHub-Nachweise. Den GitHub-Prüfstatus zeigen die [Actions](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/actions). Laufende Änderungen lassen sich in den [Pull Requests](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pulls) verfolgen.

## Owner Cockpit – verbindliche Designvorgabe

Für sämtliche Frontend-Arbeiten gilt [Owner Cockpit Design](docs/design/OWNER_COCKPIT.md). Die vom Owner freigegebenen dunkel-violetten Referenzbilder sind das visuelle Ziel; sechs Hauptgruppen mit Detailansichten, Ausnahmepriorisierung, Truth Layer und permanente STOP-/Workspace-Anzeige bleiben verbindlich. OpenCode muss vor Änderungen den lokalen Stand prüfen, bestehende Funktionen erhalten und die visuellen sowie funktionalen Abnahmekriterien nachweisen. Die beiden PNG-Referenzen sind in der Designvorgabe verlinkt. Keine Produktionsfreigabe oder Änderung bestehender Phase-Gates.
