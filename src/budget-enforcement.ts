/**
 * Transactional, workspace-scoped budget reservations for simulated/free
 * test execution. Never spends real money; production profiles stay inactive.
 */
import { withWorkspaceTransaction } from '../lib/db.js';

export type Reservation = { id: string; key: string; amountCents: number; status: string; currency: string };

async function run(workspaceId: string, fn: (tx: any) => Promise<any>) {
  return withWorkspaceTransaction(workspaceId, fn);
}

export async function reserveBudget(
  workspaceId: string, key: string, amountCents: number, limitCents: number,
  currency = 'EUR', provider: string | null = null,
): Promise<Reservation> {
  if (!Number.isFinite(amountCents) || amountCents < 0) throw Object.assign(new Error('INVALID_AMOUNT'), { code: 'INVALID_AMOUNT' });
  if (!Number.isFinite(limitCents) || limitCents <= 0) throw Object.assign(new Error('INVALID_LIMIT'), { code: 'INVALID_LIMIT' });
  if (currency !== 'EUR') throw Object.assign(new Error('UNKNOWN_CURRENCY_NO_FX'), { code: 'UNKNOWN_CURRENCY_NO_FX' });
  return run(workspaceId, async (tx: any) => {
    const existing = await tx.budgetReservation.findUnique({ where: { workspaceId_key: { workspaceId, key } } });
    if (existing) return existing as Reservation; // idempotent
    const used = await tx.budgetReservation.aggregate({
      where: { workspaceId, status: { in: ['RESERVED', 'FINALIZED'] } },
      _sum: { amountCents: true },
    });
    const current = Number(used._sum.amountCents || 0);
    if (current + amountCents > limitCents) throw Object.assign(new Error('BUDGET_EXCEEDED'), { code: 'BUDGET_EXCEEDED', current, limitCents });
    return tx.budgetReservation.create({
      data: { workspaceId, key, amountCents, currency, provider, status: 'RESERVED' },
    }) as Promise<Reservation>;
  });
}

export async function finalizeBudget(workspaceId: string, key: string, actualCents: number): Promise<Reservation> {
  if (!Number.isFinite(actualCents) || actualCents < 0) throw Object.assign(new Error('INVALID_AMOUNT'), { code: 'INVALID_AMOUNT' });
  return run(workspaceId, async (tx: any) => {
    const row = await tx.budgetReservation.findUnique({ where: { workspaceId_key: { workspaceId, key } } });
    if (!row) throw Object.assign(new Error('RESERVATION_NOT_FOUND'), { code: 'RESERVATION_NOT_FOUND' });
    if (row.status === 'RELEASED') throw Object.assign(new Error('RESERVATION_RELEASED'), { code: 'RESERVATION_RELEASED' });
    if (row.status === 'FINALIZED') return row as Reservation; // idempotent
    return tx.budgetReservation.update({ where: { id: row.id }, data: { status: 'FINALIZED', amountCents: actualCents } }) as Promise<Reservation>;
  });
}

export async function releaseBudget(workspaceId: string, key: string): Promise<Reservation> {
  return run(workspaceId, async (tx: any) => {
    const row = await tx.budgetReservation.findUnique({ where: { workspaceId_key: { workspaceId, key } } });
    if (!row) throw Object.assign(new Error('RESERVATION_NOT_FOUND'), { code: 'RESERVATION_NOT_FOUND' });
    if (row.status === 'FINALIZED') return row as Reservation; // never release recorded actual cost
    if (row.status === 'RELEASED') return row as Reservation;
    return tx.budgetReservation.update({ where: { id: row.id }, data: { status: 'RELEASED' } }) as Promise<Reservation>;
  });
}

export async function budgetUsage(workspaceId: string): Promise<{ reservedCents: number; finalizedCents: number }> {
  return run(workspaceId, async (tx: any) => {
    const rows = await tx.budgetReservation.findMany({ where: { workspaceId }, select: { status: true, amountCents: true } }) as any[];
    return {
      reservedCents: rows.filter((r) => r.status === 'RESERVED').reduce((a, r) => a + Number(r.amountCents), 0),
      finalizedCents: rows.filter((r) => r.status === 'FINALIZED').reduce((a, r) => a + Number(r.amountCents), 0),
    };
  });
}
