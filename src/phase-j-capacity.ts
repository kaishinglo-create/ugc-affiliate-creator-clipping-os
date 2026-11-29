/**
 * Phase J.4/J.6: read-only, workspace-scoped capacity and operational observations.
 *
 * No cross-tenant raw SQL, no credentials or job payloads, and no mutations.
 * Workspaces are supplied explicitly: RLS must not be bypassed for inventory.
 */
import { cpus, freemem, loadavg, totalmem } from 'node:os';
import { statfsSync } from 'node:fs';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { dailyRequestLimit } from './ai/gateway.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const WORKSPACE_RE = /^[A-Za-z0-9_-]{1,64}$/;

export interface QuotaObservation {
  name: 'ai_requests' | 'recoveries';
  used: number;
  limit: number;
  remaining: number;
  exhausted: boolean;
  window: 'utc_day';
}

export function quotaObservation(name: QuotaObservation['name'], used: number, limit: number): QuotaObservation {
  if (!Number.isSafeInteger(used) || used < 0 || !Number.isSafeInteger(limit) || limit < 0) {
    throw new Error('INVALID_QUOTA_OBSERVATION');
  }
  return { name, used, limit, remaining: Math.max(0, limit - used), exhausted: used >= limit, window: 'utc_day' };
}

export function recoveryDailyLimit(env: NodeJS.ProcessEnv = process.env): number {
  const value = Number(env.PHASE_I_MAX_RECOVERIES_PER_WORKSPACE_DAILY ?? 20);
  return Number.isFinite(value) ? Math.max(1, Math.min(1000, Math.trunc(value))) : 20;
}

function utcDayStart(now: Date): Date {
  const value = new Date(now);
  value.setUTCHours(0, 0, 0, 0);
  return value;
}

/** Host-level metrics, not falsely attributed to individual workspaces. */
export function hostCapacity(path = process.cwd()) {
  const fs = statfsSync(path);
  const bytesTotal = Number(fs.blocks) * Number(fs.bsize);
  const bytesAvailable = Number(fs.bavail) * Number(fs.bsize);
  return {
    scope: 'host',
    cpus: cpus().length,
    loadAverage1m: loadavg()[0],
    memoryBytes: { total: totalmem(), free: freemem() },
    filesystemBytes: { total: bytesTotal, available: bytesAvailable },
  };
}

export async function workspaceOperations(workspaceId: string, now = new Date()) {
  if (!WORKSPACE_RE.test(workspaceId) || !Number.isFinite(now.getTime())) throw new Error('INVALID_WORKSPACE_ID_OR_DATE');
  const start = utcDayStart(now);
  const from = new Date(now.getTime() - DAY_MS);
  return withWorkspaceTransaction(workspaceId, async (tx: any) => {
    // All reads are scoped twice: by the workspace transaction/RLS and WHERE.
    const [
      aiUsed, recoveriesUsed, queued, running, retryWait, deadLetter,
      openIncidents, criticalIncidents, detected, resolved, failedRecoveries,
      recentRuns, workspace,
    ] = await Promise.all([
      tx.auditEvent.count({ where: { workspaceId, type: 'ai_request', createdAt: { gte: start, lte: now } } }),
      tx.auditEvent.count({ where: { workspaceId, type: 'recovery_executed', createdAt: { gte: start, lte: now } } }),
      tx.job.count({ where: { workspaceId, status: 'QUEUED' } }),
      tx.job.count({ where: { workspaceId, status: 'RUNNING' } }),
      tx.job.count({ where: { workspaceId, status: 'RETRY_WAIT' } }),
      tx.job.count({ where: { workspaceId, status: 'DEAD_LETTER' } }),
      tx.incident.count({ where: { workspaceId, status: { in: ['open', 'diagnosed', 'planned', 'approved', 'executing', 'unresolved'] } } }),
      tx.incident.count({ where: { workspaceId, severity: 'critical', status: { notIn: ['resolved'] } } }),
      tx.auditEvent.count({ where: { workspaceId, type: 'incident_detected', createdAt: { gte: from, lte: now } } }),
      tx.auditEvent.count({ where: { workspaceId, type: 'incident_resolved', createdAt: { gte: from, lte: now } } }),
      tx.auditEvent.count({ where: { workspaceId, type: 'recovery_failed', createdAt: { gte: from, lte: now } } }),
      tx.recoveryRun.findMany({
        where: { workspaceId, startedAt: { gte: from, lte: now }, finishedAt: { not: null } },
        select: { startedAt: true, finishedAt: true, status: true },
        take: 1000,
        orderBy: { startedAt: 'desc' },
      }),
      tx.workspace.findFirst({ where: { id: workspaceId }, select: { id: true } }),
    ]);
    if (!workspace) throw new Error('WORKSPACE_NOT_FOUND');
    const timings = (recentRuns as Array<{ startedAt: Date | null; finishedAt: Date | null }>)
      .filter((run) => run.startedAt && run.finishedAt)
      .map((run) => Math.max(0, run.finishedAt!.getTime() - run.startedAt!.getTime()))
      .sort((a, b) => a - b);
    return {
      workspaceId,
      measuredAt: now.toISOString(),
      quotas: [
        quotaObservation('ai_requests', aiUsed, dailyRequestLimit()),
        quotaObservation('recoveries', recoveriesUsed, recoveryDailyLimit()),
      ],
      jobs: { queued, running, retryWait, deadLetter },
      incidents: { open: openIncidents, criticalOpen: criticalIncidents, detected24h: detected, resolved24h: resolved },
      recovery: {
        failed24h: failedRecoveries,
        durations: { sampleSize: timings.length, p95Ms: timings.length ? timings[Math.ceil(timings.length * 0.95) - 1] : null },
      },
      unknownQuotas: ['provider_external_rate_limits', 'platform_upload_limits'],
    };
  });
}

/** Explicit inventory only: no privileged cross-workspace enumeration. */
export async function operationsSnapshot(ids: string[], now = new Date()) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 100 ||
      ids.some((id) => typeof id !== 'string' || !WORKSPACE_RE.test(id)) ||
      new Set(ids).size !== ids.length) {
    throw new Error('INVALID_WORKSPACE_INVENTORY');
  }
  const workspaces = [];
  for (const id of ids) workspaces.push(await workspaceOperations(id, now));
  return { version: 1, measuredAt: now.toISOString(), host: hostCapacity(), workspaces };
}

export async function closeOperationsConnection() {
  await prisma.$disconnect();
}
