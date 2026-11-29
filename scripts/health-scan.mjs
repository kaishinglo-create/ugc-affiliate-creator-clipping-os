// Invoked by the budgeted monitor after npm run build.
import { recoveryStopped as stopped, dispatchRecoveryWindow } from '../dist/src/recovery-engine.js';
import { prisma, withWorkspaceTransaction } from '../dist/lib/db.js';
import { isKillSwitchActive } from '../dist/lib/security.js';
import { refreshImprovements } from '../dist/src/improvement-engine.js';
import { inspectDatabase, inspectPorts, inspectProcesses, recordIncident } from '../dist/src/incident-monitor.js';

const workspaceId = process.argv[2];
try {
  if (!stopped() && !await withWorkspaceTransaction(workspaceId, tx => isKillSwitchActive(workspaceId, tx))) {
    const signals = [...inspectPorts([3000, 3031, 3200]), inspectProcesses(['node', 'postgres']), await inspectDatabase()];
    for (const signal of signals) {
      if (stopped()) break;
      if (signal.healthy) continue;
      await recordIncident({ workspaceId, kind: signal.kind, severity: signal.severity, evidence: signal.details, respectKillSwitch: true });
    }
    await dispatchRecoveryWindow(workspaceId);
    if (!stopped() && !await withWorkspaceTransaction(workspaceId, tx => isKillSwitchActive(workspaceId, tx))) {
      await refreshImprovements({ workspaceId });
    }
  }
} finally {
  await prisma.$disconnect();
}
