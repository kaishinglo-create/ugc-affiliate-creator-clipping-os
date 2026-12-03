/**
 * Workspace-scoped personal data export.
 *
 * Collects every workspace-scoped row for the calling workspace plus the
 * calling account's own profile fields, strips credential material and
 * records an audit event. The export is a technical building block only: it
 * makes no legal compliance, GDPR conformity or completeness claim beyond the
 * columns that are actually stored.
 */
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { redactData } from '../lib/redaction.js';

/**
 * Columns that never leave the database, not even in an export. The values
 * are credential material or ciphertext; callers receive nothing for them.
 */
const NEVER_EXPORT = new Set(['passwordHash', 'tokenHash', 'ciphertext']);

/**
 * Every Prisma model that carries a `workspaceId` column. Kept explicit so
 * the export surface is reviewable instead of derived from runtime reflection.
 */
export const WORKSPACE_EXPORT_MODELS = [
  'Membership', 'Item', 'AgentRun', 'AuditEvent', 'Niche', 'Product',
  'ContentIdea', 'Integration', 'WorkflowDefinition', 'WorkflowRun', 'Job',
  'AnalyticsSnapshot', 'AffiliateClick', 'AffiliateConversion', 'AffiliateLink',
  'PublishingAccount', 'PublishingSchedule', 'Creator', 'Brand', 'Campaign',
  'Task', 'AssetVersion', 'Experiment', 'Insight', 'Approval', 'KillSwitch',
  'SecurityEvent', 'Incident', 'AgentDefinition', 'AgentTask', 'ContentPost',
  'PerformanceSnapshot', 'OperationalPolicy', 'ContentLifecycleEvent',
  'ReleaseCheck', 'InstallCheck', 'Department', 'OrchestrationRun',
  'OrchestrationTask', 'DelegationRecord', 'ApiCredential', 'ApiConnection',
  'ApiIntegrationEvent', 'OAuthAuthorization', 'DiscoveryCandidate',
  'DiscoverySchedule', 'MediaSource', 'ResearchReport', 'QualityReport',
  'RecoveryRun', 'ImprovementTask', 'SandboxRun', 'PublishingAccountCredential',
  'Skill', 'SkillVersion', 'SkillEvaluation', 'EnterpriseMemory',
  'KnowledgeTransfer', 'DecisionReplay',
] as const;

/** Prisma client accessors are lowerCamelCase (`AgentRun` → `agentRun`). */
function accessor(model: string): string {
  return model.charAt(0).toLowerCase() + model.slice(1);
}

function stripCredentialColumns(row: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (NEVER_EXPORT.has(key)) continue;
    result[key] = value;
  }
  return result;
}

export interface DataExportInput {
  workspaceId: string;
  actorUserId: string;
}

export interface DataExportResult {
  exportedAt: string;
  workspaceId: string;
  account: {
    id: string;
    email: string;
    name: string | null;
    createdAt: Date;
    updatedAt: Date;
  } | null;
  models: number;
  rows: number;
  counts: Record<string, number>;
  data: Record<string, unknown[]>;
  /** Honest marker: this is a technical export, not a legal compliance claim. */
  legalComplianceClaimed: false;
}

/**
 * Exports all workspace-scoped rows for `workspaceId`. Runs inside the
 * workspace transaction so row-level security applies to every read.
 */
export async function exportWorkspaceData(input: DataExportInput): Promise<DataExportResult> {
  // Profile columns are read before the workspace transaction and never
  // include `passwordHash`.
  const account = await prisma.user.findUnique({
    where: { id: input.actorUserId },
    select: { id: true, email: true, name: true, createdAt: true, updatedAt: true },
  });

  const result = await withWorkspaceTransaction(input.workspaceId, async (tx: any) => {
    const data: Record<string, unknown[]> = {};
    const counts: Record<string, number> = {};
    let rows = 0;

    for (const model of WORKSPACE_EXPORT_MODELS) {
      const found: Record<string, unknown>[] = await tx[accessor(model)].findMany({
        where: { workspaceId: input.workspaceId },
      });
      counts[model] = found.length;
      rows += found.length;
      data[model] = found.map((row) => stripCredentialColumns(row));
    }

    await writeAuditEvent({
      tx,
      workspaceId: input.workspaceId,
      userId: input.actorUserId,
      runId: null,
      type: 'data_export_created',
      actor: input.actorUserId,
      data: { models: WORKSPACE_EXPORT_MODELS.length, rows },
    });

    // Second defence in depth: redact credential-looking keys and text.
    return { data: redactData(data) as Record<string, unknown[]>, counts, rows };
  });

  return {
    exportedAt: new Date().toISOString(),
    workspaceId: input.workspaceId,
    account,
    models: WORKSPACE_EXPORT_MODELS.length,
    rows: result.rows,
    counts: result.counts,
    data: result.data,
    legalComplianceClaimed: false,
  };
}
