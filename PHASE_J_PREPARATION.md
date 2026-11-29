# Phase J — Vorbereitung (2026-11-28)

Status: **Arbeitspakete 1 bis 3 im Arbeitsbaum implementiert und isoliert getestet.**

## Ziel

Autonomer 24/7-Dauerbetrieb auf Basis der Phase-I-Selbstheilung und
Self-Improving-Funktionen, weiterhin innerhalb der bestehenden
Governance-Grenzen (STOP-Flag, Freigaben, Budget, Audit, Rollback).

## Voraussetzungen

- Phase I vollständig abgenommen und freigegeben.
- Controller/Supervisor bleiben bis zur ausdrücklichen Freigabe gestoppt.
- Echte Live-Verifikation ist separat blockiert und kein Teil von Phase J.

## Vorbereitete Themen

1. Dauerhafter Health-/Incident-Loop mit harten Budgets.
2. Geplante, auditierte Selbstheilungsfenster mit menschlicher Freigabe für
   destruktive Aktionen.
3. Self-Improving-Zyklus mit Sandbox, Review-Agent und menschlicher Übernahme.
4. Ressourcen- und Quota-Überwachung über alle Workspaces.
5. Disaster-Recovery und Rollback-Strategie für den Dauerbetrieb.
6. Erweiterte Observability (Metriken aus echten Audit-/Incident-Daten).

## Health-/Incident-Monitor

Nach dem Build prüft `npm run monitor:health -- WORKSPACE_ID --once` einmalig
die Ports 3000, 3031 und 3200, die Prozessliste und Datenbanktransaktionen.
Mit `--loop` läuft der Monitor im Vordergrund. Voraussetzung sind Linux mit
Bash, flock und GNU timeout sowie die konfigurierte Anwendungsdatenbank.
Ein Prüfversuch pro Checkout und 15 Minuten ist zulässig, auch nach einem
Fehler oder Neustart. Der Zeitstempel und die exklusive Sperre liegen unter
`docs/completion/controller/`. Ein Scan erhält 60 Sekunden Laufzeit und
fünf Sekunden zum Beenden. Beide Controller-STOP-Dateien beenden den Loop.
Der Workspace-Kill-Switch sperrt den Scan und wird bei der Vorfallserfassung
erneut geprüft. Neue Vorfälle und Audit-Ereignisse werden gemeinsam gespeichert.

## Geplante Selbstheilungsfenster

Beim Planen über `POST /api/recoveries/:incidentId/plan` kann ein Operator
ein einmaliges Fenster als `{"window":{"start":"…","end":"…"}}` übergeben.
Beide Werte sind ISO-8601-Zeitpunkte mit Zeitzone. Die Freigabe erfolgt über
`POST /api/recoveries/:runId/approve`. Der Monitor berücksichtigt je Scan
höchstens einen freigegebenen Lauf des gewählten Workspaces, zuerst den mit
dem frühesten Fensterende. Das Fenster gilt ab Start bis ausschließlich Ende.
Die bisherige manuelle Ausführung bleibt für Pläne ohne Fenster verfügbar.

Der Monitor prüft alle 15 Minuten. Kurze Fenster können zwischen zwei
Prüfungen verstreichen. Nach Ablauf erfolgt keine automatische Nachholung.
Audit-Einträge verknüpfen Planung, Freigabe und Ausführung mit der Lauf-ID.

## Verbesserungen prüfen und übernehmen

Der Health-Monitor aktualisiert nach der Prüfung das Backlog aus den vorhandenen
Audit-Ereignissen. Unter Agents → Improvement Backlog öffnen Owner und Admins
einen Vorschlag und reichen einen Git-Diff ein. Die statische Prüfung benötigt
`PHASE_I_SANDBOX_ENABLED=1` und eine lokale Git-Arbeitskopie. Sie prüft den
Diff gegen den aktuellen Commit in einem temporären Git-Index. Erlaubt sind
reguläre Textdateien in src, tests und public mit den unterstützten Endungen
ts, js, css und html. Governance-Pfade bleiben gesperrt.

Der Dialog zeigt den geprüften Patch und seinen Basis-Commit. Nach der
persönlichen Freigabe lässt sich genau diese Version herunterladen und manuell
übernehmen. Ein überarbeiteter Patch benötigt eine neue Freigabe. Die Prüfung
führt den Kandidaten nicht aus. Funktionstests des Kandidaten und die tatsächliche
Integration liegen bei der übernehmenden Person.

## Wiederaufnahme

Fortsetzung an `PHASE_I_TASKS.json` / `PHASE_J_PREPARATION.md` nach separater
Freigabe. Kein Deployment, kein Publishing, kein Controller-Neustart ohne
eigene Freigabe.
