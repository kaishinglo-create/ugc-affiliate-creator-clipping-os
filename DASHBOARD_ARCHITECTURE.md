# Dashboard-Architektur (Zwischenstand)

Die bestehende statische Oberfläche (`public/index.html`, `public/styles.css`, `public/dashboard.css`) verwendet `public/app.js` als alleinige Runtime und `public/dashboard.js` für die Cockpit-Darstellung. Fastify (`src/index.ts`) bleibt das Backend; keine zusätzliche Datenbank, Agenten-Runtime oder Authentifizierung wurde eingeführt.

Die zwei gelieferten Referenzbilder definieren die gewünschte dunkle, violette Cockpit- und Detailansicht. Die vorhandene gruppierte Navigation und die kompakten Cockpit-Panels wurden beibehalten; eine dreispaltige Aufgaben-/Zielreihe und Status-/Security-Panels ergänzt. Mangels authentifiziertem Backend ist der pixelgenaue Vergleich der Cockpit- und 17 Detailansichten nicht abgeschlossen. Nicht vorhandene Kennzahlen bleiben unbekannt; KDP bleibt geplant.

Feature-Branch basiert auf `staging/p0-isolated-preview` (`cc54fbf`), dessen Vercel-Rewrite auf das isolierte Staging-Backend zeigt; der AI-Status-Fix wurde als `5926d27` übernommen. Der Branch ist staging-spezifisch und darf nicht unverändert in Produktion übernommen werden. Kein Deployment oder Merge.
