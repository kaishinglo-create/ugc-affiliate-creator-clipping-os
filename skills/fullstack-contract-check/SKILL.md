---
name: fullstack-contract-check
description: Prüft UI→API→Service→DB/Runtime→Response→UI/Audit-Verträge auf Drift.
---

# fullstack-contract-check

- Trace für kritische Flows: Handler, Validation (Zod), AuthZ, Service, DB-Transaktion/RLS, Response-Schema, UI-States, Audit.
- Contract-Drift (Feldnamen, Statuscodes, Fehlermeldungen) konkret mit Datei:Ort dokumentieren.
- Keine „Fake“-Erfolge durch stilles Umschreiben von Erwartungen ohne Begründung.
