# Phase K — Production Acceptance

Status: Vorbereitung, keine produktive Aktivierung.
Basis: 19673fbcba610159246bda6f2a6377b0adac332d. Phase J Post-Merge-CI 46238996882 SUCCESS.

## Arbeitspakete und Abnahmekriterien

| Paket | Umfang | Nachweis |
|---|---|---|
| K.1 | Funktionsinventar, Architektur, UI, API, DB, Agenten, Platzhalter | Pfadbasierte Matrix implemented/partial/missing, reproduzierbare Tests |
| K.2 | Account-Onboarding, OAuth, Token-Verschlüsselung, API/MCP-Connectoren | RLS, Rollen, Refresh/Revoke, fehlende Credentials ehrlich anzeigen |
| K.3 | UGC Affiliate, Clipping, Creator Revenue getrennt | Jeweils vollständige E2E-Kette; externe Live-Nachweise separat |
| K.4 | Autonomie, Recovery, Improvement | Budgets, Freigaben, Sandbox, Kill-Switch, Rollback und Audit |
| K.5 | Dauerbetrieb, Last, Crash-Recovery | Isolierter Soak-Test, Ressourcenmessung, Restore und dokumentierte RPO/RTO |
| K.6 | Security, Datenschutz, Governance | Auth/RLS, Secret-Scan, Datenlöschung, Bedrohungsmodell |
| K.7 | Free-only Betrieb | Keine bezahlten Fallbacks, Rate-Limits, Ressourcenlimits, externe Quoten unbekannt falls nicht messbar |
| K.8 | Gesamtabnahme und Betriebshandbuch | CI, qa:full, offene Blocker, reproduzierbare Start-/Stop-/Restore-Anleitung |

## Reihenfolge
K.1 beginnt mit einem ausschließlich lesenden Inventar. Keine Behauptung über ungeprüfte Funktionen. K.2 folgt erst nach dokumentiertem Ist-Stand. Externe Konten nicht verbinden und keine Live-Veröffentlichung auslösen ohne gesonderte Freigabe.

## Governance
STOP nicht entfernen, Controller/Supervisor nicht starten, kein Deployment, keine kostenpflichtigen Dienste. Testdaten nur in isolierten Testumgebungen; keine Mock-Daten als echte Betriebsdaten darstellen. Produktionsfreigabe getrennt von technischer Abnahme.

## Übernommene Blocker
Produktiver Dauerbetrieb, Restore realer Betriebsdaten, externe Provider-Quoten, automatische Alert-Zustellung und lokale Betriebsprüfung bleiben offen. Statische Patch-Prüfung ist kein Nachweis autonomer Codeausführung.


## K.3 Erweiterung — autonome UGC-Affiliate-Produktion und Marktforschung
Anforderung: eigenständige Neuproduktion von UGC-Werbevideos, nicht nur Clipping vorhandener Medien; kontinuierliches automatisches Market Research. Status: geplant, nicht implementiert oder abgenommen.

| Paket | Umfang | Abnahme |
|---|---|---|
| K.3.1 | UGC Video Generation Engine: Skript, Storyboard, generierte Szenen, Voiceover, Schnitt, Untertitel, CTA | Reales lokales Videoartefakt, Provenienz, Qualitätsprüfung, Freigabe |
| K.3.2 | Market Research Engine: Nachfrage, Trends, Zielgruppen, Quellen | Wiederkehrende budgetierte Jobs, belegte Quellen, Aktualität, dedup, Fehlerstatus |
| K.3.3 | Competitor Intelligence | Nachvollziehbare öffentliche Werbe- und Wettbewerbsanalyse, keine unzulässige Datenerhebung |
| K.3.4 | Product Opportunity Scoring | Konfigurierbare Gewichte, fehlende Daten als unbekannt, reproduzierbare Bewertung |
| K.3.5 | Affiliate Opportunity Discovery | Nachweisbare Angebote, Provisionen, Bedingungen und Gültigkeit |
| K.3.6 | Creative A/B Tests | Varianten mit eindeutiger Zuordnung, Freigabe, reale Messwerte |
| K.3.7 | Revenue Feedback | Attribution, tatsächliche Provisionen getrennt von Schätzungen, überprüfbare Verbesserungsvorschläge |

Research- und Creative/Video-Departments unter CEO/COO; Research -> Opportunity -> Affiliate -> Script/Storyboard -> Generation -> Quality/Compliance -> menschliche Freigabe -> Publishing -> Revenue Feedback. Clipping und Creator Revenue bleiben eigenständige Geschäftsbereiche.

Providerneutraler lokaler Generator (ComfyUI als Kandidat, Wan/LTX nach Hardware- und Lizenzprüfung); FFmpeg-Komposition und lokales TTS als Kandidaten. Cloud-Adapter nur bei nachweislich kostenfreiem Kontingent und expliziter Konfiguration; kein bezahlter Fallback. Quellenadapter nur mit zulässigem Zugriff, Herkunft, Zeitstempel und Quoten; keine erfundenen Marktwerte. Scheduler/Queue, Leases, Retry/DLQ, Kill-Switch, harte Ressourcenbudgets und Audit wiederverwenden. Keine erfundenen Testimonials oder ungeprüften Produktclaims; synthetische Medien und Affiliate-Werbung angemessen kennzeichnen. Keine Veröffentlichung ohne Freigabe. Sicherheitskorrekturen vor produktiver Aktivierung.

## Geplante externe Integrationen (2026-11-29)

- **Firecrawl** (https://github.com/firecrawl/firecrawl): K.3.2/K.3.3 Research-Adapter nach K.2-Basis; providerneutral, lokal bevorzugt, ohne bezahlten Fallback. Für Affiliate, Creator Revenue, UGC und später KDP. Abnahme: Lizenz-/Hardwareprüfung, Quellenherkunft, SSRF-/Prompt-Injection-Schutz, Budgets, echte lokale Smoke-Tests; MCP über bestehende Integrationsschicht.
- **Awesome Selfhosted** (https://github.com/awesome-selfhosted/awesome-selfhosted): nach Phase K als Katalogbasis für Self-Hosted App Center und Tool Discovery & Integration. Bestehende Fähigkeiten zuerst inventarisieren; Lizenz-, Sicherheits- und Ressourcenprüfung, isolierte Installation nur nach Freigabe, gepinnte Versionen, Rollback und Registrierung in Skillbibliothek.

Beide Integrationen sind geplant, nicht implementiert oder abgenommen. Keine Installation oder produktive Aktivierung durch diese Roadmap-Änderung. K.2 bleibt Priorität.
