---
description: Führt relevante Security-/STOP-Prüfungen aus (statisch + gezielte Tests)
agent: stop-safety-reviewer
---
Prüfe STOP/Kill-Switch, Side-Effect-Aufrufer und zugehörige Tests (`src/stop-gate.ts`, `tests/stop-*`, `tests/*stop*`). Berichte konkrete Risiken mit Dateipfaden; keine Codeänderungen ohne ausdrückliche Anweisung, keine Live-Aktionen.
