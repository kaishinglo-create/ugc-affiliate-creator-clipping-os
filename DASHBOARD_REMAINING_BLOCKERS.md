# Offene Blocker

1. Isolierter, autorisierter Staging-Zugang und eine geeignete Testdatenbank fehlen; weder geschützte Workspaces noch Produktionsdaten für Tests verwenden.
2. Vollständiger 1:1-Abgleich beider Designreferenzen sowie aller Detailansichten ist offen; keine visuellen Beispielzahlen als Fakten übernehmen.
3. Repository-weites vollständiges Wiring-Inventar und Reparatur aller Aktionen stehen aus. Workspace-Auswahl, Abbruch laufender Requests und sicherer Datenwechsel müssen entworfen und gegen Race Conditions getestet werden.
4. DB-gestützte vollständige Tests, reale Session-/Rollen-/STOP-/Isolationstests, Mobile-, Tastatur- und Browserakzeptanz stehen aus.
5. Dependency-Audit meldet 11 Advisories; Secret-Scanner nicht vorhanden. Keine Produktionsfreigabe.
6. CI-Runtime erfordert laut `package.json` Node 22; Workspace nutzt Node 24. Betriebs- und Sicherheitsverhalten unter korrekter Laufzeit erneut verifizieren.
7. Staging-Rewrite des Branches darf nicht in Produktionskonfiguration gelangen. Kein Merge oder Deployment durchgeführt.
8. AI-Status bei fehlgeschlagener Budgetabfrage serverseitig und in allen Konsumenten fail-closed absichern; siehe Sicherheitsbericht.
