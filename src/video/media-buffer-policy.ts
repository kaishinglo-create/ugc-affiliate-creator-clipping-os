export const MEDIA_BUFFER_LIMIT_BYTES = 800_000_000;
export const MEDIA_OBJECT_LIMIT_BYTES = 40_000_000;

/** Pure preflight only. Caller must obtain authoritative usage and atomically
 * reserve capacity; this function alone cannot prevent concurrent overbooking. */
export function assertMediaBufferCapacity(usedBytes: number, reservedBytes: number, requestedBytes: number): void {
  if (![usedBytes, reservedBytes, requestedBytes].every(n => Number.isSafeInteger(n) && n >= 0) || requestedBytes === 0)
    throw new Error('MEDIA_QUOTA_UNKNOWN');
  if (requestedBytes > MEDIA_OBJECT_LIMIT_BYTES) throw new Error('MEDIA_OBJECT_TOO_LARGE');
  if (usedBytes > MEDIA_BUFFER_LIMIT_BYTES || reservedBytes > MEDIA_BUFFER_LIMIT_BYTES - usedBytes ||
      requestedBytes > MEDIA_BUFFER_LIMIT_BYTES - usedBytes - reservedBytes)
    throw new Error('MEDIA_BUFFER_FULL');
}
