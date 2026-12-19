---
name: master-controller-execution
description: Korrekte Nutzung des bestehenden Master Controllers (claim/checkpoint/complete/fail/block/recover).
---

# master-controller-execution

- Nutze nur `scripts/master-execution-controller.mjs` und `scripts/validate-master-execution-state.mjs` mit `UGC_OS_MASTER_EXECUTION_STATE.json`.
- Ablauf: validate → status/next/explain → ggf. claim → Arbeit → checkpoint/complete oder fail/block/recover.
- Keine parallele Engine, Claims respektieren, Approval-Gates beachten, bei unklarem State fail-closed.
- Jede Änderung am State nur über den Controller-Flow dokumentieren; keine erfundenen Statuswerte.
