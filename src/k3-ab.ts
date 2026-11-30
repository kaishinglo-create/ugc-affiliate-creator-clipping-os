/**
 * K.3.6 creative A/B tests: dedicated variant identity, human approval before
 * measurement, and real supplied measurements only. No simulated outcomes.
 */
import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';

function invalid(code: string, status = 400): Error {
  return Object.assign(new Error(code), { statusCode: status });
}

export async function createCreativeExperiment(input: {
  workspaceId: string;
  actor: string;
  name: string;
  hypothesis?: string;
  metric?: string;
  variants: Array<{ name: string; description?: string }>;
}): Promise<any> {
  const name = String(input.name ?? '').trim().slice(0, 300);
  if (!name) throw invalid('INVALID_NAME');
  const variants = Array.isArray(input.variants) ? input.variants : [];
  if (variants.length < 2 || variants.length > 8) throw invalid('INVALID_VARIANT_COUNT');
  return withWorkspaceTransaction(input.workspaceId, async (tx: any) => {
    const experiment: any = await tx.experiment.create({
      data: {
        workspaceId: input.workspaceId, name, hypothesis: input.hypothesis?.slice?.(0, 1000) ?? null,
        metric: input.metric?.slice?.(0, 200) ?? null, status: 'draft',
      },
    });
    for (const variant of variants) {
      await tx.experimentVariant.create({
        data: { experimentId: experiment.id, name: String(variant.name ?? '').slice(0, 200), description: variant.description?.slice?.(0, 500) ?? null },
      });
    }
    await writeAuditEvent({
      tx, workspaceId: input.workspaceId, userId: input.actor, runId: null,
      type: 'k3_experiment_created', actor: input.actor,
      data: { experimentId: experiment.id, variantCount: variants.length },
    });
    return experiment;
  });
}

export async function approveCreativeExperiment(input: {
  workspaceId: string;
  experimentId: string;
  actor: string;
}): Promise<any> {
  return withWorkspaceTransaction(input.workspaceId, async (tx: any) => {
    const experiment: any = await tx.experiment.findFirst({
      where: { id: input.experimentId, workspaceId: input.workspaceId },
    });
    if (!experiment) throw invalid('EXPERIMENT_NOT_FOUND', 404);
    if (experiment.status !== 'draft') throw invalid('INVALID_EXPERIMENT_STATE', 409);
    const approval: any = await tx.approval.create({
      data: {
        workspaceId: input.workspaceId, entityType: 'creative_experiment', entityId: experiment.id,
        status: 'approved', requestedBy: input.actor, decidedBy: input.actor, decidedAt: new Date(),
      },
    });
    const updated: any = await tx.experiment.update({
      where: { id: experiment.id }, data: { status: 'running' },
    });
    await writeAuditEvent({
      tx, workspaceId: input.workspaceId, userId: input.actor, runId: null,
      type: 'k3_experiment_approved', actor: input.actor,
      data: { experimentId: experiment.id, approvalId: approval.id },
    });
    return updated;
  });
}

export async function recordCreativeMeasurement(input: {
  workspaceId: string;
  experimentId: string;
  variantId: string;
  actor: string;
  value: number;
  sampleSize: number;
}): Promise<any> {
  if (!Number.isFinite(input.value) || !Number.isFinite(input.sampleSize) || input.sampleSize < 1) throw invalid('INVALID_MEASUREMENT');
  return withWorkspaceTransaction(input.workspaceId, async (tx: any) => {
    const experiment: any = await tx.experiment.findFirst({
      where: { id: input.experimentId, workspaceId: input.workspaceId },
    });
    if (!experiment) throw invalid('EXPERIMENT_NOT_FOUND', 404);
    if (experiment.status !== 'running') throw invalid('EXPERIMENT_NOT_RUNNING', 409);
    const approval: any = await tx.approval.findFirst({
      where: {
        workspaceId: input.workspaceId, entityType: 'creative_experiment',
        entityId: experiment.id, status: 'approved', revokedAt: null,
      },
    });
    if (!approval) throw invalid('APPROVAL_REQUIRED', 409);
    const variant: any = await tx.experimentVariant.findFirst({
      where: { id: input.variantId, experimentId: experiment.id },
    });
    if (!variant) throw invalid('VARIANT_NOT_FOUND', 404);
    const measurement: any = await tx.experimentMeasurement.create({
      data: { variantId: variant.id, value: input.value, sampleSize: Math.trunc(input.sampleSize) },
    });
    await writeAuditEvent({
      tx, workspaceId: input.workspaceId, userId: input.actor, runId: null,
      type: 'k3_measurement_recorded', actor: input.actor,
      data: { experimentId: experiment.id, variantId: variant.id, sampleSize: input.sampleSize },
    });
    return measurement;
  });
}

export async function listCreativeExperiments(workspaceId: string): Promise<any[]> {
  return withWorkspaceTransaction<any[]>(workspaceId, async (tx: any) => {
    const rows: any[] = await tx.experiment.findMany({
      where: { workspaceId }, orderBy: { createdAt: 'desc' }, take: 100,
      include: { variants: { include: { measurements: true } } },
    });
    return rows.map((row) => ({
      id: row.id, name: row.name, status: row.status, metric: row.metric,
      variants: row.variants.map((variant: any) => ({
        id: variant.id,
        name: variant.name,
        measurementCount: variant.measurements.length,
        average: variant.measurements.length
          ? variant.measurements.reduce((sum: number, m: any) => sum + Number(m.value), 0) / variant.measurements.length
          : null,
        totalSamples: variant.measurements.reduce((sum: number, m: any) => sum + Number(m.sampleSize), 0),
      })),
    }));
  });
}
