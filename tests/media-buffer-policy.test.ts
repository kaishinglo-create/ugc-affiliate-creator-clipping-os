import { describe, expect, it } from 'vitest';
import { assertMediaBufferCapacity as check } from '../src/video/media-buffer-policy.js';
describe('media buffer policy', () => {
  it('accepts exact capacity', () => expect(() => check(750_000_000,10_000_000,40_000_000)).not.toThrow());
  it('rejects overbooking', () => expect(() => check(750_000_001,10_000_000,40_000_000)).toThrow('MEDIA_BUFFER_FULL'));
  it('rejects oversized objects', () => expect(() => check(0,0,40_000_001)).toThrow('MEDIA_OBJECT_TOO_LARGE'));
  it.each([NaN, Infinity, -1, 0.5])('rejects invalid usage %s', n => expect(() => check(n,0,1)).toThrow('MEDIA_QUOTA_UNKNOWN'));
  it('rejects zero reservation', () => expect(() => check(0,0,0)).toThrow('MEDIA_QUOTA_UNKNOWN'));
});
