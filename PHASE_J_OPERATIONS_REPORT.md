# Phase J — Ressourcen, Quoten und Observability (J.4/J.6, erster Ausbau)

## Umfang

Die Datei `src/phase-j-capacity.ts` beobachtet ausschließlich reale
Daten aus `AuditEvent`, `Job`, `Incident` und `RecoveryRun`.
Die tägliche KI-Quote wird genauso wie im AI-Gateway aus
`AI_MAX_DAILY_REQUESTS_PER_WORKSPACE` (bzw. Ollama-Fallback) gelesen.
Die Recovery-Quote folgt `PHASE_I_MAX_RECOVERIES_PER_WORKSPACE_DAILY`.
UTC-Tagesgrenzen gelten für beide Quoten.

Ein Betriebssnapshot erfasst außerdem CPU-Anzahl, 1-Minuten-Load, freien
RAM und freien Speicherplatz des **gesamten Hosts**. Diese Werte dürfen
nicht als exakte Auslastung eines einzelnen Workspaces interpretiert werden.

Die Incident-Zahlen und Recovery-Laufzeiten ergeben sich aus bestehenden
Datenbankeinträgen. Fehlende Messungen erscheinen als `null`, niemals
als erfundene Null-Millisekunden.

## Ausführung (explizit, rein lesend)

```bash
npm ci
npm run build
node --env-file=.env scripts/phase-j-status.mjs WORKSPACE_ID_1 WORKSPACE_ID_2
```

Der Operator übergibt **alle** zu beobachtenden Workspace-IDs explizit.
Es gibt absichtlich kein globales Datenbank-Bypass- oder Admin-API;
jede Abfrage erfolgt in einer RLS-gebundenen Workspace-Transaktion.
Fehler eines Workspaces verhindern einen scheinbar vollständigen Bericht.

Die JSON-Ausgabe enthält keinerlei Zugangsdaten, API-Antworten,
Job-Payloads oder Roh-Audit-Daten. Sie startet keine Worker, führt keine
Recovery aus und setzt das STOP-Flag nicht zurück. Auch bei gesetztem
STOP-Flag ist eine rein lesende Bestandsaufnahme zulässig.

## Nicht als implementiert ausgeben

- Externe Plattform-Rate-Limits werden als **unbekannt** markiert, nicht
  als frei verfügbar. Sie brauchen geprüfte, plattformspezifische Daten.
- Diese Berichte **erzwingen** keine neuen Ressourcen-/Provider-Quoten;
  bestehende Enforcement-Pfade bleiben unverändert.
- Es gibt noch keine automatisch gestartete Mehr-Workspace-Abfrage,
  keine UI, keine Alert-Zustellung und keine dauerhafte Metrikhistorie.
- Das ist keine Disaster-Recovery-Abnahme und kein 24/7-Nachweis.
- Typecheck, Tests, RLS-/Governance-Prüfungen und CI-Status müssen vor
  einer J.4/J.6-Abnahme auf dem PR-Head nachgewiesen werden.

## Sicherheitsgrenzen

Controller und Supervisor bleiben gestoppt. Kein Deployment, Publishing
oder Provider-Fallback auf kostenpflichtige Angebote. Main-Merge und
Phase-K-Start erfordern gesonderte Abnahme.
