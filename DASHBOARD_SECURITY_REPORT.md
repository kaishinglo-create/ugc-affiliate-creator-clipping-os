# Sicherheitsbericht (Zwischenstand)

- Backend-Autorisierung für STOP bleibt unverändert und maßgeblich; unbekannter STOP-Status wird nicht als sicher angezeigt. Statusänderung wurde nicht live ausgeführt.
- Neue Status- und Eventansichten sind lesend; untrusted Eventfelder werden HTML-escaped. Degradierte AI-Budgetdaten werden als unbekannt angezeigt. Statusabfragen starten keine Inferenz.
- `src/ai/gateway.ts:getAIStatus` setzt bei fehlgeschlagener Budgetabfrage `error`, berechnet `configured` jedoch unabhängig davon und gibt einen Ersatzwert für `used` zurück. `src/index.ts` verwendet `configured` und `budget.remaining` bei der Agent-Readiness. Dadurch kann Readiness bei degradierter Budgetabfrage irreführend sein; serverseitige Fehlerbehandlung und alle Konsumenten müssen vor einer Freigabe fail-closed geprüft und getestet werden. Die neue Cockpit-Anzeige behandelt diesen Status als unbekannt.
- Vollständige Workspace-Wechsel-/Race-Analyse und Live-Rollen-/Isolationstests ausstehend; kein Sicherheitsfreigabe-Nachweis.
- `npm audit --omit=dev`: 4 Advisories (3 high, 1 critical), u. a. `cross-spawn` (Windows Command Injection) und `effect` (ReDoS). `npm audit`: 11 (7 moderate, 3 high, 1 critical). Keine Unterdrückung oder ungeprüfte Breaking-Upgrades.
- Kein dedizierter Secret-Scanner installiert; Secret-Scan nicht durchgeführt. Es wurden keine neuen Secrets ins Projekt geschrieben.
