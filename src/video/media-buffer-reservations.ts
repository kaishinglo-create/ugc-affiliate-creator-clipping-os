import { withWorkspaceTransaction } from '../../lib/db.js';
import { isKillSwitchActive } from '../../lib/security.js';
import { assertStopClear } from '../stop-gate.js';
import { assertMediaBufferCapacity } from './media-buffer-policy.js';

export interface MediaBufferReservation {
  reservationId: string;
  reservedBytes: number;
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
