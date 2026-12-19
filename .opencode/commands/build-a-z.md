---
description: Startet/steuert kontinuierliche A–Z Master Execution über build-agents und Master Controller
agent: build-agents
---
Starte den UGC OS Master Execution A–Z Zyklus (kontinuierlich, keine redundanten Stop-Fragen innerhalb genehmigter lokaler Arbeit):
1. `node scripts/validate-master-execution-state.mjs` und `node scripts/master-execution-controller.mjs status` ausführen.
2. `next`/`explain` für den nächsten ausführbaren Task prüfen (P0/Dependencies beachten).
3. Arbeit im Controller-Flow: claim (falls nötig) → implementieren/testen → checkpoint/complete/fail/block → sofort nächsten Task.
4. Nach jeder Phase: verifier-gates + unabhängige Review/Security-Checks veranlassen, Findings fixen, retesten, Evidence speichern, Checkpoint, weiter.
Regeln: WIP erhalten, keine destruktiven Git-Befehle, kein Push/Deploy, Free-only, STOP/Security einhalten, keine erfundenen PASS.
