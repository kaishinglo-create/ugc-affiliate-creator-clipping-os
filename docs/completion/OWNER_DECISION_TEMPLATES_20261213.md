# Owner-Entscheidungsvorlagen (2026-12-13)

| # | Aktion | Nutzen | Änderung | Kosten | Risiko | Rückfall | Alternative | Freigabe |
|---|---|---|---|---|---|---|---|---|
| 1 | REMOTION-001 echten Import ausführen | Bestätigt, dass kein State-Duplikat entsteht | Keine (3 Tasks bereits vorhanden) | 0 EUR | Gering; State-Revision ändert sich | Dry-run-Ergebnis bleibt gültig | NO_OP dokumentieren | `import-tasks --dry-run false` nach Owner-OK |
| 2 | REMOTION-002 AWS-Render-Worker aktivieren | 30 s/1080p Full-HD möglich | Neue externe Ressource, kein Primärcode | AWS-Guthaben, Verbrauch ungemessen | Kostenüberschreitung, falsche Region | Worker sofort beenden, lokal preview | Lokale 480p-Renders weiter nutzen | AWS-Spend + Budgetlimit + Laufzeitlimit |
| 3 | MT-044 GitHub-Integration/CI | Konsolidierter, CI-geprüfter Stand | Push/PR auf Integration Branch | 0 EUR (Free-Tier) | Konflikte #5, CI-Fehler | PR schließen, lokal weiterarbeiten | Isolierte Kopie weiter testen | Push/PR/CI-Dispatch |
| 4 | T-PROD Produktionsfreigabe | Echter Betrieb | Deployment, Migrations, ENV | Plattformkosten unbekannt | STOP/RLS/Compliance | Rollback auf letzten Stand | weiter lokal | Explizites GO |
| 5 | OWNER-VISUAL-APPROVAL | Designabnahme abgeschlossen | Kein Code | 0 EUR | Subjektive Abweichungen | Korrekturen beauftragen | Galerie ergänzen | Screenshot-Galerie bestätigen |
| 6 | R-KDP Scope | KDP als Geschäftsbereich | Neue Tasks/Funktionen | Unbekannt | Scope creep | als PROPOSED führen | eigenständiges Projekt | Fachliche Entscheidung |
| 7 | Produktive Autonomie | Runner führt Tasks automatisch aus | Runner-State aktiv | 0 EUR (Free-Executoren) | Fehlausführung, Endlosschleife | `runner stop`, STOP aktivieren | run-once manuell | `UGC_OWNER_AUTONOMY_APPROVAL=true` + `start --enabled` |
| 8 | Budgetmodus aktivieren | Kostenbegrenzung im Betrieb | Konfiguration aktiv | 100–1000 EUR/Monat je Profil | Falsche Preisbasis | Profil deaktivieren | inaktive Vorlage belassen | Profilwahl + Preisquellen |
