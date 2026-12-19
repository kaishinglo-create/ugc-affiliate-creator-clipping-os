---
description: Führt übergeordnete Verifikation (validate + relevante Gates) aus und sammelt Evidence
agent: verifier-gates
---
Führe eine strukturierte Gesamtprüfung aus:
- `node scripts/validate-master-execution-state.mjs`
- Relevante Gates aus `AGENTS.md`/`package.json` (typecheck, lint, build, test) je nach Umfang
- Ergebnisbericht mit Kommandos, Exit-Codes, Pass/Fail/Blocked und Hinweisen auf Evidence-Pfade.
Keine Codeänderungen.
