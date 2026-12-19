---
description: Setzt Master Execution am letzten gültigen Checkpoint fort
agent: build-agents
---
Setze die Arbeit fort:
1. `node scripts/master-execution-controller.mjs status` und ggf. `doctor` prüfen.
2. Aktiven Checkpoint/Claim respektieren (`recover`/`release` nur regelkonform).
3. Mit `next`/`explain` den nächsten sicheren Schritt bestimmen und im Controller-Flow fortfahren.
Keine erneute Voll-Audit-Schleife ohne Notwendigkeit; bestehende Evidence wiederverwenden, wo gültig.
