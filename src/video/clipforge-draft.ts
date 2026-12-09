import { createHash } from 'node:crypto';
import { withWorkspaceTransaction } from '../../lib/db.js';
import { isKillSwitchActive } from '../../lib/security.js';
import { assertStopClear } from '../stop-gate.js';

/** Internal only: caller must authenticate workspace membership and authorize
 * draft creation. No external calls, no approval creation, no dispatch. */
export async function createClipforgeDraft(workspaceId: string, assetId: string, script: string) {
  if (!workspaceId || !assetId || typeof script !== 'string' || !script.trim() || script.length > 12000)
    throw new Error('CLIPFORGE_INVALID_DRAFT');
  if (process.env.CLIPFORGE_ENABLED !== 'true') throw new Error('CLIPFORGE_DISABLED');
  assertStopClear('clipforge.draft');
  const idempotencyKey = 'clipforge:draft:' + createHash('sha256')
    .update(JSON.stringify([workspaceId, assetId, script])).digest('hex');
  return withWorkspaceTransaction(workspaceId, async tx => {
    if (await isKillSwitchActive(workspaceId, tx)) throw new Error('CLIPFORGE_KILL_SWITCH');
    const asset = await tx.assetVersion.findFirst({ where: { id: assetId, workspaceId } });
    if (!asset) throw new Error('CLIPFORGE_ASSET_NOT_FOUND');
    assertStopClear('clipforge.draft');
    return tx.job.upsert({
      where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey } },
      update: {},
      create: { workspaceId, idempotencyKey, type: 'CLIPFORGE_RENDER', category: 'clipforge',
        status: 'WAITING_FOR_APPROVAL', maxAttempts: 1,
        payload: { assetId, script, estimatedCostCents: 0, productionEnabled: false } },
    });
  });
}
