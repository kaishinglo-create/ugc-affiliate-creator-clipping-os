# UGC OS

**Vercel-Preview:** [UGC OS öffnen](https://ugc-affiliate-creator-clipping-3wohwjykg.vercel.app)

**UGC Affiliate Creator Clipping OS** ist eine lokal ausgerichtete Plattform für Content-Produktion und Erlösauswertung. Sie verbindet vier Arbeitsbereiche mit einer gemeinsamen Job-Queue, Medienverarbeitung und Freigabe. Ein Creator kann damit beispielsweise aus einem langen Video mehrere Kurzclips erstellen, sie für verschiedene Kanäle aufbereiten und nach der Veröffentlichung die importierten Leistungsdaten auswerten.

## Vier Arbeitsbereiche

| Bereich | Workflow | Entwicklungsstand |
| --- | --- | --- |
| **UGC Affiliate** | Angebote und Zielgruppen recherchieren → Kampagnen und Inhalte vorbereiten → Zielkonto und Affiliate-Links prüfen → Ergebnisse auswerten | Importierte Affiliate-Daten werden verarbeitet. Die durchgängige automatische Zuordnung von Conversions und Einnahmen ist offen. |
| **Creator Revenue** | Kanäle und Marken verwalten → Content planen → Beiträge zur Freigabe vorlegen → Kennzahlen und Erlöse auswerten | Für Multi-Account-Verwaltung und Publishing gibt es lokale Adapter. Autorisierte Live-Nachweise für Publishing, Analytics und Erlöszuordnung stehen aus. |
| **Clipping** | Quellvideo importieren → transkribieren → Ausschnitte auswählen → Untertitel, Thumbnails und Formatvarianten erzeugen → exportieren | Die lokale FFmpeg-/Whisper-Pipeline erzeugt Medienartefakte. Die durchgängige Abnahme des Clipping-Studios steht aus. |
| **Amazon KDP** | Nische und Zielgruppe recherchieren → Manuskript und Cover erstellen → Qualität prüfen → Druckpaket vorbereiten → Veröffentlichung freigeben | Geplanter Arbeitsbereich. Eine integrierte KDP-Veröffentlichung steht aus. |

## So arbeitet das System

1. **Auftrag erfassen.** Der gewählte Arbeitsbereich legt Aufgaben und Ergebnisse fest. Die gespeicherte CEO-/COO-/Abteilungsstruktur unterstützt die Delegation und prüft Agentenausgaben. Der Ablauf folgt überwiegend festen Regeln.
2. **Aufgaben ausführen.** Die Job-Queue nutzt Leases und Heartbeats. Fehlgeschlagene Aufgaben können erneut versucht werden. Dauerhafte Fehler landen in der Dead-Letter-Queue.
3. **Ergebnisse prüfen.** Je nach Auftrag entstehen Skripte, Medienartefakte oder Auswertungen. Beim Publishing binden Zielkonto und Prüfsumme die Freigabe an den konkreten Auftrag.
4. **Ergebnisse nachvollziehen.** PostgreSQL Row-Level Security, workspacebezogene Transaktionen und ein Audit-Log unterstützen Zugriffstrennung und Nachvollziehbarkeit. OAuth-, MCP- und API-Anything-Adapter verwalten externe Anbindungen.


## Geplante Erweiterung: UGC Autonomous AI

Das UGC OS soll einen Grok-Bot-inspirierten persönlichen KI-Assistenten direkt in die bestehende Plattform integrieren. Ziel sind eigenständige Planung, CEO-/COO-Delegation, persistentes Gedächtnis und Skills, isolierte Computer- und Browserarbeit, proaktive Hintergrundaufgaben, Benachrichtigungen und kontrolliertes Lernen über alle vier Arbeitsbereiche. Die bestehende Queue, Datenbank, MCP/API-Anbindungen und Freigaben werden wiederverwendet.

**Status: geplant, nicht implementiert oder abgenommen.** Zuerst werden STOP, Rollen, Memory-ACL und Free-only-Budgets konsolidiert. Externe Aktionen bleiben an Berechtigungen, Plattformregeln und erforderliche menschliche Freigaben gebunden; keine bezahlten Fallbacks. Details und Abnahmekriterien: [Master-Roadmap nach Phase K](MASTER_ROADMAP_POST_K.md#erweiterung-2026-12-07--ugc-autonomous-ai-grok-bot-inspiriert).

## Roadmap

| Priorität | Was noch zu erledigen ist |
| --- | --- |
| **Lokale Abläufe stabilisieren** | Clipping-Studio und Backend auf denselben API-Vertrag bringen. Dateizugriffe in der Qualitätsprüfung begrenzen. Umsatzzuordnung und Erzeugung von Verbesserungstasks korrigieren. |
| **Betriebsgrenzen absichern** | STOP durchgängig berücksichtigen, Freigaberollen und Memory-Zugriffe härten und die Free-only-Vorgabe zentral durchsetzen. |
| **Integrationen abnehmen** | OAuth, Token-Lebenszyklus, kontoübergreifende Isolation, Publishing, Analytics und MCP mit autorisierten Konten prüfen. |
| **Agentenwissen nutzbar machen** | Die lokal dokumentierte Wissensschicht mit versionierten Skills, Memory, Transfer und Replay in die Agentenausführung einbinden. |
| **Arbeitsbereiche ausbauen** | KDP integrieren. Firecrawl, AutoClip und passende Werkzeuge aus Awesome Selfhosted für Recherche und Medienverarbeitung evaluieren. |

Die Angaben zu offenen Fehlern basieren auf dem in der bisherigen README dokumentierten lokalen Audit vom 2. Dezember 2026. Den GitHub-Prüfstatus zeigen die [Actions](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/actions). Laufende Änderungen lassen sich in den [Pull Requests](https://github.com/kaishinglo-create/ugc-affiliate-creator-clipping-os/pulls) verfolgen.

## Owner Cockpit – verbindliche Designvorgabe

Für sämtliche Frontend-Arbeiten gilt [Owner Cockpit Design](docs/design/OWNER_COCKPIT.md). Die vom Owner freigegebenen dunkel-violetten Referenzbilder sind das visuelle Ziel; sechs Hauptgruppen mit Detailansichten, Ausnahmepriorisierung, Truth Layer und permanente STOP-/Workspace-Anzeige bleiben verbindlich. OpenCode muss vor Änderungen den lokalen Stand prüfen, bestehende Funktionen erhalten und die visuellen sowie funktionalen Abnahmekriterien nachweisen. Die beiden PNG-Referenzen sind in der Designvorgabe verlinkt. Commit 045b7da vom Owner gemeldet, auf GitHub nicht verifiziert. Keine Produktionsfreigabe oder Änderung bestehender Phase-Gates.
