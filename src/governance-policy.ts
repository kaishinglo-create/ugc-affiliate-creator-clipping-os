/**
 * Server-side policy for autonomous actions. Callers never supply their own
 * approval requirement or budget cap; both are derived here from the action
 * type and operator-controlled environment policy.
 */
export type GovernanceActionPolicy = {
  requireApproval: boolean;
  dailyCap: number;
  risk: 'local_read_only' | 'approval_required';
};

/** Actions with no external side effect may be checked without an approval row. */
const SAFE_LOCAL_ACTIONS = new Set([
  'local_inspection',
  'sandbox_command',
  'kill_switch_check',
]);

export const GOVERNANCE_SAFE_LOCAL_ACTIONS = Object.freeze([...SAFE_LOCAL_ACTIONS]);

/** Fail-closed default: invalid configuration disables autonomous actions. */
export function governanceDailyCap(env: NodeJS.ProcessEnv = process.env): number {
  const raw = String(env.K4_DAILY_ACTION_CAP ?? '100').trim();
  if (!/^\d+$/.test(raw)) return 0;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

export function governancePolicyFor(actionType: string, env: NodeJS.ProcessEnv = process.env): GovernanceActionPolicy {
  const dailyCap = governanceDailyCap(env);
  return SAFE_LOCAL_ACTIONS.has(actionType)
    ? { requireApproval: false, dailyCap, risk: 'local_read_only' }
    : { requireApproval: true, dailyCap, risk: 'approval_required' };
}
