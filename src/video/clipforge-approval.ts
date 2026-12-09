import { withWorkspaceTransaction } from '../../lib/db.js';
import { isKillSwitchActive } from '../../lib/security.js';
import { assertStopClear } from '../stop-gate.js';

/** Read-only prerequisite, not authorization to dispatch. Caller must authenticate
 * workspace membership and recheck all production policy evidence before dispatch. */
export async function assertClipforgeJobApproval(workspaceId: string, jobId: string, approvalId: string): Promise<void> {
  if (!workspaceId || !jobId || !approvalId) throw new Error('CLIPFORGE_APPROVAL_REQUIRED');
  if (process.env.CLIPFORGE_ENABLED !== 'true') throw new Error('CLIPFORGE_DISABLED');
  assertStopClear('clipforge.approval');
  await withWorkspaceTransaction(workspaceId, async (tx) => {
    if (await isKillSwitchActive(workspaceId, tx)) throw new Error('CLIPFORGE_KILL_SWITCH');
    const job = await tx.job.findFirst({ where: { id: jobId, workspaceId, category: 'clipforge' } });
    if (!job) throw new Error('CLIPFORGE_JOB_NOT_FOUND');
    const approval = await tx.approval.findFirst({ where: {
      id: approvalId, workspaceId, entityType: 'clipforge_job', entityId: jobId,
      status: 'approved', revokedAt: null,
    } });
    if (!approval || !approval.decidedBy || !approval.decidedAt ||
        (approval.expiresAt && approval.expiresAt.getTime() <= Date.now())) {
      throw new Error('CLIPFORGE_APPROVAL_REQUIRED');
    }
    assertStopClear('clipforge.approval');
  });
}
