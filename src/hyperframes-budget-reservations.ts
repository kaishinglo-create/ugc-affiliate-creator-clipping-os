import { withWorkspaceTransaction } from '../lib/db.js';

const MiB = 1024 * 1024;
const RESERVED_MEMORY_BASE_BYTES = 256 * MiB;

export type HyperframesBudgetReservation = {
  reservationId: string;
  idempotencyKey: string;
  reservedCpuMs: number;
  reservedMemBytes: number;
  reservedDiskBytes: number;
};

export type HyperframesBudgetDecision = { allowed: true } | { allowed: false; reason: string };

function object(value: unknown): Record<string, any> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, any>
    : null;
}

export function hyperframesReservationAmounts(payload: unknown): Omit<HyperframesBudgetReservation, 'reservationId' | 'idempotencyKey'> {
  const outer = object(payload);
  const input = object(outer?.input) ?? outer;
  const render = object(input?.render);
  const output = object(render?.output);
  const cpuMs = Number(render?.timeoutMs);
  const width = Number(output?.width);
  const height = Number(output?.height);
  const diskBytes = Number(render?.maxOutputBytes);
  if (!Number.isSafeInteger(cpuMs) || cpuMs < 1_000 || cpuMs > 600_000 ||
      !Number.isSafeInteger(width) || width < 320 || width > 3_840 ||
      !Number.isSafeInteger(height) || height < 240 || height > 2_160 ||
      !Number.isSafeInteger(diskBytes) || diskBytes < 1 || diskBytes > 500 * MiB) {
    throw new Error('HYPERFRAMES_BUDGET_INPUT_INVALID');
  }
  // Reserve a conservative RGBA frame working set plus fixed browser/runtime
  // overhead. The values come from the validated job payload, not user quotas.
  const memoryBytes = RESERVED_MEMORY_BASE_BYTES + width * height * 16;
  if (!Number.isSafeInteger(memoryBytes)) throw new Error('HYPERFRAMES_BUDGET_INPUT_INVALID');
  return { reservedCpuMs: cpuMs, reservedMemBytes: memoryBytes, reservedDiskBytes: diskBytes };
}

function keyFor(jobId: string, attempt: number): string {
  if (!jobId || jobId.length > 128 || !Number.isSafeInteger(attempt) || attempt < 1) {
    throw new Error('HYPERFRAMES_BUDGET_ID_INVALID');
  }
  return `${jobId}:${attempt}`;
}

export async function reserveHyperframesBudgetTx(
  tx: any,
  workspaceId: string,
  jobId: string,
  attempt: number,
  payload: unknown,
): Promise<{ allowed: true; reservation: HyperframesBudgetReservation } | HyperframesBudgetDecision> {
  const idempotencyKey = keyFor(jobId, attempt);
  const amounts = hyperframesReservationAmounts(payload);
  const rows = await tx.$queryRaw<Array<{ allowed: boolean; reservationId: string | null; reason: string | null }>>`
    SELECT "allowed", "reservationId", "reason"
    FROM public.reserve_hyperframes_render_budget(
      ${workspaceId}::text, ${idempotencyKey}::text,
      ${amounts.reservedCpuMs}::integer, ${BigInt(amounts.reservedMemBytes)}::bigint,
      ${BigInt(amounts.reservedDiskBytes)}::bigint
    )
  `;
  const row = rows[0];
  if (!row) throw new Error('HYPERFRAMES_BUDGET_RESERVATION_UNKNOWN');
  if (!row.allowed) return { allowed: false, reason: row.reason ?? 'HYPERFRAMES_BUDGET_EXCEEDED' };
  if (typeof row.reservationId !== 'string') throw new Error('HYPERFRAMES_BUDGET_RESERVATION_UNKNOWN');
  return { allowed: true, reservation: { reservationId: row.reservationId, idempotencyKey, ...amounts } };
}

export async function settleHyperframesBudgetTx(
  tx: any,
  workspaceId: string,
  jobId: string,
  attempt: number,
  actualDiskBytes: number,
): Promise<void> {
  if (!Number.isSafeInteger(actualDiskBytes) || actualDiskBytes < 0 || actualDiskBytes > 500 * MiB) {
    throw new Error('HYPERFRAMES_BUDGET_SETTLEMENT_INVALID');
  }
  const rows = await tx.$queryRaw<Array<{ settled: boolean }>>`
    SELECT public.settle_hyperframes_render_budget(
      ${workspaceId}::text, ${keyFor(jobId, attempt)}::text, ${BigInt(actualDiskBytes)}::bigint
    ) AS "settled"
  `;
  if (rows.length !== 1 || rows[0]?.settled !== true) throw new Error('HYPERFRAMES_BUDGET_SETTLEMENT_FAILED');
}

export async function releaseHyperframesBudgetTx(
  tx: any,
  workspaceId: string,
  jobId: string,
  attempt: number,
): Promise<void> {
  const rows = await tx.$queryRaw<Array<{ released: boolean }>>`
    SELECT public.release_hyperframes_render_budget(
      ${workspaceId}::text, ${keyFor(jobId, attempt)}::text
    ) AS "released"
  `;
  if (rows.length !== 1 || rows[0]?.released !== true) throw new Error('HYPERFRAMES_BUDGET_RELEASE_FAILED');
}

export async function releaseHyperframesBudget(
  workspaceId: string,
  jobId: string,
  attempt: number,
): Promise<void> {
  await withWorkspaceTransaction(workspaceId, tx => releaseHyperframesBudgetTx(tx, workspaceId, jobId, attempt));
}

export async function hyperframesBudgetDecision(
  workspaceId: string,
  jobId: string,
  attempt: number,
): Promise<HyperframesBudgetDecision> {
  return withWorkspaceTransaction(workspaceId, tx => hyperframesBudgetDecisionTx(tx, workspaceId, jobId, attempt));
}

export async function hyperframesBudgetDecisionTx(
  tx: any,
  workspaceId: string,
  jobId: string,
  attempt: number,
): Promise<HyperframesBudgetDecision> {
  const rows = await tx.$queryRaw<Array<{ status: string }>>`
    SELECT "status"
    FROM public.hyperframes_render_budget_reservation_status(
      ${workspaceId}::text, ${keyFor(jobId, attempt)}::text
    )
  `;
  return rows[0]?.status === 'RESERVED'
    ? { allowed: true }
    : { allowed: false, reason: 'HYPERFRAMES_BUDGET_RESERVATION_UNAVAILABLE' };
}
