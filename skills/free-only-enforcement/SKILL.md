---
name: free-only-enforcement
description: Erzwingt Free-only (keine Kosten, keine Paid-Fallbacks, unbekannte Kosten => block).
---

# free-only-enforcement

- Vor jedem Provider/Tool-Call: Kostenstatus prüfen (bekannt/free). Unbekannt => Abbruch/Block.
- Keine automatischen Upgrades auf kostenpflichtige Modelle/Dienste, keine Credit-Käufe.
- Dokumentiere Kostenannahmen explizit; bei Zweifeln blocken.
