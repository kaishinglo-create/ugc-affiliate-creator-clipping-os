---
name: verifier-quality-gates
description: Ermittelt und führt tatsächliche Quality-Gate-Kommandos aus und protokolliert Ergebnisse.
---

# verifier-quality-gates

- Kommandos aus `AGENTS.md`/`package.json` ableiten (z. B. tsc, eslint, build, vitest, validate). In Termux ggf. Node-Entry-Points nutzen.
- Jeden Lauf protokollieren: Befehl, Exit-Code, Kurzfassung. Keine erfundenen Pass-Werte.
- Bei Umweltfehlern (DB fehlt etc.) als BLOCKED markieren, nicht als bestanden.
