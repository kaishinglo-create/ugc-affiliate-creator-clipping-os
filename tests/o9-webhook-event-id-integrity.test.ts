import { describe, expect, it, vi } from 'vitest';
vi.mock('../lib/db.js', () => ({ withWorkspaceTransaction: vi.fn() }));
vi.mock('../lib/audit.js', () => ({ writeAuditEvent: vi.fn() }));
import { validateWebhookEventId, webhookIdempotencyKey } from '../src/affiliate-webhook.js';

describe('O.9 webhook event identity', () => {
  it.each([199, 200])('preserves %i characters', (length) => {
    const id = 'a'.repeat(length);
    expect(validateWebhookEventId(id)).toBe(id);
  });
  it('rejects overlong IDs instead of truncating', () => {
    expect(() => validateWebhookEventId('a'.repeat(201))).toThrow('INVALID_EVENT_ID');
  });
  it('distinguishes IDs with a long common prefix', () => {
    const prefix = 'a'.repeat(199);
    expect(webhookIdempotencyKey('provider', prefix + 'b')).not.toBe(webhookIdempotencyKey('provider', prefix + 'c'));
  });
  it('uses deterministic provider-bound keys', () => {
    expect(webhookIdempotencyKey('a', 'b:c')).not.toBe(webhookIdempotencyKey('a:b', 'c'));
    expect(webhookIdempotencyKey('a', 'b')).toBe(webhookIdempotencyKey('a', 'b'));
  });
});
