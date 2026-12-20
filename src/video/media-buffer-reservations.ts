import { withWorkspaceTransaction } from '../../lib/db.js';
import { isKillSwitchActive } from '../../lib/security.js';
import { assertStopClear } from '../stop-gate.js';
import { assertMediaBufferCapacity } from './media-buffer-policy.js';

export interface MediaBufferReservation {
  reservationId: string;
  reservedBytes: number;
}

export type MediaReservationErrorCode =
  | 'MEDIA_RESERVATION_INVALID'
  | 'MEDIA_RESERVATION_RUNTIME_UNAVAILABLE'
  | 'MEDIA_RESERVATION_DENIED'
  | 'MEDIA_QUOTA_EXCEEDED'
  | 'MEDIA_KILL_SWITCH'
  | 'MEDIA_QUOTA_UNKNOWN';

export function classifyMediaReservationError(error: unknown): { code: MediaReservationErrorCode; message: string } {
  const msg = String((error as any)?.message ?? error ?? '');
  const pg = String((error as any)?.code ?? '');
  if (msg === 'MEDIA_KILL_SWITCH' || msg.includes('kill switch')) return { code: 'MEDIA_KILL_SWITCH', message: 'Kill switch active; media reservation blocked.' };
  if (msg === 'MEDIA_RESERVATION_INVALID') return { code: 'MEDIA_RESERVATION_INVALID', message: 'Invalid media reservation request.' };
  if (msg === 'MEDIA_QUOTA_UNKNOWN') return { code: 'MEDIA_QUOTA_UNKNOWN', message: 'Media reservation result unknown; fail-closed.' };
  if (pg === '42501' || pg === '42883' || /permission denied/i.test(msg) || /function .* does not exist/i.test(msg) || /must be owner|not authorized/i.test(msg)) {
    return { code: 'MEDIA_RESERVATION_RUNTIME_UNAVAILABLE', message: 'Media reservation runtime unavailable for current role; export blocked (fail-closed).' };
  }
  if (/quota|exceed|insufficient|buffer/i.test(msg)) return { code: 'MEDIA_QUOTA_EXCEEDED', message: 'Media quota exceeded; reservation denied.' };
  return { code: 'MEDIA_RESERVATION_DENIED', message: 'Media reservation denied.' };
}

export async function assertMediaReservationRuntimeAvailable(workspaceId: string): Promise<void> {
  if (typeof workspaceId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(workspaceId)) {
    throw Object.assign(new Error('MEDIA_RESERVATION_INVALID'), { code: 'MEDIA_RESERVATION_INVALID' });
  }
  assertStopClear('media.reserve');
  try {
    await withWorkspaceTransaction(workspaceId, async tx => {
      if (await isKillSwitchActive(workspaceId, tx)) throw new Error('MEDIA_KILL_SWITCH');
      // Fail-closed probe: confirms callable runtime exists for this role.
      // Uses a zero-byte probe shape only for availability classification; actual reservation
      // is performed by reserveMediaBuffer. Any permission/quota ambiguity => deny.
      await tx.$queryRaw`SELECT has_function_privilege(current_user, 'public.reserve_media_buffer(text,text,integer)', 'EXECUTE') AS ok`;
    });
  } catch (error) {
    const classified = classifyMediaReservationError(error);
    const err = Object.assign(new Error(classified.message), { code: classified.code, cause: error });
    throw err;
  }
}

/**
 * Fail-closed preflight for reservationspflichtige operations.
 * Blocks before rendering/export when runtime unavailable/denied.
 */
export async function requireMediaReservationOrBlock(
  workspaceId: string,
  idempotencyKey: string,
  bytes: number,
): Promise<MediaBufferReservation> {
  try {
    return await reserveMediaBuffer(workspaceId, idempotencyKey, bytes);
  } catch (error) {
    const classified = classifyMediaReservationError(error);
    throw Object.assign(new Error(classified.message), { code: classified.code, cause: error });
  }
}

export interface MediaBufferRelease {
  reservationId: string;
  releasedBytes: number;
  status: 'RELEASED';
  idempotent: boolean;
}

/**
 * Internal-only release. Must be called only after an authorized workspace
 * reservation outcome is certain. Idempotent for the same workspace+key:
 * releasing an already-released reservation returns the same release result.
 * Uncertain outcomes must NOT trigger release.
 *
 * STOP does not block safe cleanup release of an already-known reservation
 * (prevents quota leak). New reservations/exports remain STOP-blocked.
 */
export async function releaseMediaBuffer(
  workspaceId: string,
  idempotencyKey: string,
  reservationId?: string,
): Promise<MediaBufferRelease> {
  if (typeof workspaceId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(workspaceId) ||
      typeof idempotencyKey !== 'string' || !idempotencyKey.trim() || idempotencyKey.length > 160) {
    throw new Error('MEDIA_RESERVATION_INVALID');
  }
  if (reservationId !== undefined && (typeof reservationId !== 'string' || !reservationId.trim() || reservationId.length > 128)) {
    throw new Error('MEDIA_RESERVATION_INVALID');
  }
  try {
    return await withWorkspaceTransaction<MediaBufferRelease>(workspaceId, async tx => {
      // Safe cleanup: allow release accounting even during STOP to avoid quota leak.
      // No new side effect is created; only an existing reservation can be released.
      const rows = await tx.$queryRaw<MediaBufferRelease[]>`
        SELECT "reservationId", "releasedBytes", "status", "idempotent"
        FROM public.release_media_buffer(
          ${workspaceId}::text,
          ${idempotencyKey}::text,
          ${reservationId ?? null}::text
        )
      `;
      const row = rows[0] as any;
      if (rows.length !== 1 || typeof row?.reservationId !== 'string' ||
          typeof row?.releasedBytes !== 'number' || row?.status !== 'RELEASED' ||
          typeof row?.idempotent !== 'boolean') {
        throw new Error('MEDIA_QUOTA_UNKNOWN');
      }
      return { reservationId: row.reservationId, releasedBytes: row.releasedBytes, status: 'RELEASED', idempotent: row.idempotent };
    });
  } catch (error) {
    const classified = classifyMediaReservationError(error);
    throw Object.assign(new Error(classified.message), { code: classified.code, cause: error });
  }
}

/**
 * Internal-only reservation. The caller must authenticate and authorize
 * workspace membership before invoking this function. No public API/worker
 * dispatch is attached here; reserving is not proof of an uploaded object.
 *
 * The database RPC serializes reservations across ALL workspaces using its
 * single global quota row, which RLS-scoped ordinary queries cannot see.
 */
export async function reserveMediaBuffer(
  workspaceId: string,
  idempotencyKey: string,
  bytes: number,
): Promise<MediaBufferReservation> {
  if (typeof workspaceId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(workspaceId) ||
      typeof idempotencyKey !== 'string' || !idempotencyKey.trim() || idempotencyKey.length > 160) {
    throw new Error('MEDIA_RESERVATION_INVALID');
  }
  // Also checks finite safe integers, strictly positive, max 40 MB.
  assertMediaBufferCapacity(0, 0, bytes);
  assertStopClear('media.reserve');
  return withWorkspaceTransaction<MediaBufferReservation>(workspaceId, async tx => {
    if (await isKillSwitchActive(workspaceId, tx)) throw new Error('MEDIA_KILL_SWITCH');
    assertStopClear('media.reserve');
    const rows = await tx.$queryRaw<MediaBufferReservation[]>`
      SELECT "reservationId", "reservedBytes"
      FROM public.reserve_media_buffer(${workspaceId}::text, ${idempotencyKey}::text, ${bytes}::integer)
    `;
    if (rows.length !== 1 || typeof rows[0]?.reservationId !== 'string' ||
        rows[0]?.reservedBytes !== bytes) throw new Error('MEDIA_QUOTA_UNKNOWN');
    return rows[0];
  });
}
