import { assertStopClear } from '../stop-gate.js';

/** Policy prerequisite only. Evidence must come from trusted server-side
 * workspace transactions, never HTTP request bodies. No external job submission. */
export interface ClipforgeEvidence {
  workspaceId: string;
  projectWorkspaceId: string;
  approvalWorkspaceId: string;
  approved: boolean;
  freeEntitlementVerified: boolean;
  estimatedCostCents: number;
  paidFallback: boolean;
  assetsRightsVerified: boolean;
}

export function assertClipforgePolicy(evidence: ClipforgeEvidence): void {
  if (process.env.CLIPFORGE_ENABLED !== 'true') throw new Error('CLIPFORGE_DISABLED');
  assertStopClear('clipforge.production');
  if (!evidence.workspaceId || evidence.workspaceId !== evidence.projectWorkspaceId ||
      evidence.workspaceId !== evidence.approvalWorkspaceId) throw new Error('CLIPFORGE_WORKSPACE_MISMATCH');
  if (evidence.approved !== true) throw new Error('CLIPFORGE_APPROVAL_REQUIRED');
  if (evidence.freeEntitlementVerified !== true || evidence.estimatedCostCents !== 0 ||
      evidence.paidFallback !== false) throw new Error('CLIPFORGE_FREE_ONLY_REQUIRED');
  if (evidence.assetsRightsVerified !== true) throw new Error('CLIPFORGE_ASSET_RIGHTS_REQUIRED');
}
