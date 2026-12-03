import 'dotenv/config';
import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { encryptCredential, resetMasterKeyCache } from '../src/api-integration-center/crypto.js';
import { setProbeContextOverride } from '../src/api-integration-center/service.js';
import { refreshPublishingAccount, revokePublishingAccount } from '../src/api-integration-center/service.js';
import { bindSocialAccountToken } from '../src/social-account-binding.js';

/**
 * TikTok publishing-account lifecycle: refresh, revocation and cross-workspace
 * isolation against the *existing* implementation. Provider calls are stubbed
 * through the standard probe override; no live TikTok request is made and no
 * live result is claimed (the real authorization run stays EXTERNAL_BLOCKED
 * until TIKTOK_CLIENT_KEY/SECRET exist).
 */

let app: any;
const workspaceIds: string[] = [];
let wsA = '';
let wsB = '';

// Fixed account keys so the stubbed provider can map tokens to open_ids.
const KEY_REFRESH = 'tt-open-refresh';
const KEY_REVOKE = 'tt-open-revoke';
const KEY_REVOKEFAIL = 'tt-open-revokefail';
const KEY_MISMATCH = 'tt-open-mismatch';
const KEY_ISOLATE = 'tt-open-isolate';

let revokeCalls: Array<{ url: string; token: string | null }> = [];

beforeAll(async () => {
  vi.stubEnv('API_INTEGRATIONS_MASTER_KEY', randomBytes(32).toString('base64'));
  vi.stubEnv('TIKTOK_CLIENT_KEY', 'tt-client-key-test');
  vi.stubEnv('TIKTOK_CLIENT_SECRET', 'tt-client-secret-test');
  vi.stubEnv('PHASE_K_RECOVERY_STOP_FILE', `/tmp/opencode/tiktok-lifecycle-no-stop-${process.pid}`);
  resetMasterKeyCache();
  app = await buildServer();

  const signup = async (label: string) => {
    const suffix = randomUUID();
    const email = `${label}-${suffix}@x.com`;
    const slug = `${label}-${suffix}`;
    const res = await app.inject({
      method: 'POST', url: '/api/auth/signup',
      payload: { email, password: 'password1234', workspaceName: label, workspaceSlug: slug },
    });
    expect(res.statusCode).toBe(201);
    const id = res.json().workspace.id as string;
    workspaceIds.push(id);
    return id;
  };
  wsA = await signup('tt-a');
  wsB = await signup('tt-b');

  setProbeContextOverride({
    fetchImpl: (async (input: any, init: any) => {
      const url = String(input);
      if (url.includes('/v2/oauth/token/')) {
        // Refresh grant answer. The same new access token is returned for
        // every account so the open_id mapping below can decide the outcome.
        return new Response(JSON.stringify({
          access_token: 'tt-access-new', refresh_token: 'tt-refresh-new',
          expires_in: 3600, scope: 'user.info.basic',
        }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url.includes('/v2/user/info/')) {
        const bearer = String((init?.headers as any)?.Authorization ?? '').replace(/^Bearer\s+/, '');
        const openId = bearer === 'tt-access-new' ? KEY_REFRESH : 'tt-open-other';
        return new Response(JSON.stringify({ error: { code: 'ok' }, data: { user: { open_id: openId } } }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (url.includes('/v2/oauth/revoke/')) {
        const token = new URLSearchParams(String(init?.body ?? '')).get('token');
        revokeCalls.push({ url, token });
        if (token === 'tt-access-revokefail') {
          return new Response(JSON.stringify({ error: { code: 'invalid_grant' } }), { status: 400, headers: { 'content-type': 'application/json' } });
        }
        return new Response(JSON.stringify({ error: { code: 'ok' } }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response(JSON.stringify({ error: { code: 'ok' } }), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch,
    sleep: async () => undefined,
  } as any);
});

afterAll(async () => {
  setProbeContextOverride(null);
  if (app) await app.close();
  if (workspaceIds.length) {
    await prisma.workspace.deleteMany({ where: { id: { in: workspaceIds } } });
  }
  resetMasterKeyCache();
  vi.unstubAllEnvs();
  await prisma.$disconnect();
});

async function createTikTokAccount(accountKey: string, payload: Record<string, unknown>) {
  return withWorkspaceTransaction(wsA, async (tx: any) => {
    const account = await tx.publishingAccount.create({
      data: { workspaceId: wsA, platform: 'tiktok', accountKey },
    });
    const encrypted = encryptCredential(
      { platform: 'tiktok', providerAccountId: accountKey, identityVerified: true, ...payload },
      wsA, `publishing-account:${account.id}`,
    );
    await tx.publishingAccountCredential.create({
      data: { workspaceId: wsA, accountId: account.id, ...encrypted, expiresAt: null },
    });
    return account.id as string;
  });
}

describe('tiktok account lifecycle (refresh, revocation, isolation)', () => {
  it('refreshes the TikTok token, re-verifies the open_id and audits the event', async () => {
    const accountId = await createTikTokAccount(KEY_REFRESH, {
      accessToken: 'tt-access-old', refreshToken: 'tt-refresh-old', scopes: ['user.info.basic'],
    });

    const result = await refreshPublishingAccount(wsA, accountId, 'lifecycle-test');
    expect(result.accountId).toBe(accountId);
    expect(result.identityVerified).toBe(true);
    expect(result.tokenExpiresAt).toBeTruthy();

    const stored = await withWorkspaceTransaction<any>(wsA, (tx: any) =>
      tx.publishingAccountCredential.findUnique({ where: { workspaceId: wsA, accountId } }));
    expect(stored).not.toBeNull();
    expect(stored.refreshFailures).toBe(0);
    expect(stored.nextRefreshAt).toBeNull();

    // The plaintext token never reaches the API surface.
    const events = await withWorkspaceTransaction<any>(wsA, (tx: any) =>
      tx.auditEvent.findMany({ where: { workspaceId: wsA, type: 'social_account_token_refreshed' } }));
    expect(events.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(events)).not.toContain('tt-refresh-new');

    // Decrypt to prove the rotated refresh token was persisted encrypted.
    const { decryptCredential } = await import('../src/api-integration-center/crypto.js');
    const payload = decryptCredential(stored, wsA, `publishing-account:${accountId}`);
    expect(payload.accessToken).toBe('tt-access-new');
    expect(payload.refreshToken).toBe('tt-refresh-new');
    expect(payload.identityVerified).toBe(true);
  });

  it('refuses to refresh when the provider open_id does not match the stored identity', async () => {
    const accountId = await createTikTokAccount(KEY_MISMATCH, {
      accessToken: 'tt-access-mismatch', refreshToken: 'tt-refresh-mismatch', scopes: ['user.info.basic'],
    });

    await expect(refreshPublishingAccount(wsA, accountId, 'lifecycle-test'))
      .rejects.toThrow('SOCIAL_IDENTITY_NOT_VERIFIED');

    const stored = await withWorkspaceTransaction<any>(wsA, (tx: any) =>
      tx.publishingAccountCredential.findUnique({ where: { workspaceId: wsA, accountId } }));
    // Failed refresh keeps the old credential and records backoff instead of
    // silently accepting an unverified identity.
    const { decryptCredential } = await import('../src/api-integration-center/crypto.js');
    const payload = decryptCredential(stored, wsA, `publishing-account:${accountId}`);
    expect(payload.accessToken).toBe('tt-access-mismatch');
    expect(stored.refreshFailures).toBe(1);
    expect(stored.nextRefreshAt).not.toBeNull();
  });

  it('revokes a TikTok account locally and reports the provider result honestly', async () => {
    const accountId = await createTikTokAccount(KEY_REVOKE, {
      accessToken: 'tt-access-revoke', refreshToken: 'tt-refresh-revoke', scopes: ['user.info.basic'],
    });
    revokeCalls = [];

    const result = await revokePublishingAccount(wsA, accountId, 'lifecycle-test');
    expect(result).toEqual({ accountId, removed: true, providerRevoked: true });
    expect(revokeCalls).toHaveLength(1);
    expect(revokeCalls[0].url).toContain('https://open.tiktokapis.com/v2/oauth/revoke/');

    // Local credential is gone regardless of the provider answer.
    const stored = await withWorkspaceTransaction<any>(wsA, (tx: any) =>
      tx.publishingAccountCredential.findUnique({ where: { workspaceId: wsA, accountId } }));
    expect(stored).toBeNull();

    const events = await withWorkspaceTransaction<any>(wsA, (tx: any) =>
      tx.auditEvent.findMany({ where: { workspaceId: wsA, type: { in: ['social_account_revocation_requested', 'social_account_revocation_result'] } } }));
    expect(events.length).toBeGreaterThanOrEqual(2);
    expect(JSON.stringify(events)).not.toContain('tt-refresh-revoke');
  });

  it('keeps local deletion even when the provider revocation fails', async () => {
    const accountId = await createTikTokAccount(KEY_REVOKEFAIL, {
      accessToken: 'tt-access-revokefail', refreshToken: 'tt-refresh-revokefail', scopes: ['user.info.basic'],
    });

    const result = await revokePublishingAccount(wsA, accountId, 'lifecycle-test');
    // Honest reporting: removed locally, provider-side revocation NOT claimed.
    expect(result).toEqual({ accountId, removed: true, providerRevoked: false });

    const stored = await withWorkspaceTransaction<any>(wsA, (tx: any) =>
      tx.publishingAccountCredential.findUnique({ where: { workspaceId: wsA, accountId } }));
    expect(stored).toBeNull();
  });

  it('rejects refresh, revocation and binding from a foreign workspace', async () => {
    const accountId = await createTikTokAccount(KEY_ISOLATE, {
      accessToken: 'tt-access-isolate', refreshToken: 'tt-refresh-isolate', scopes: ['user.info.basic'],
    });

    await expect(refreshPublishingAccount(wsB, accountId, 'intruder'))
      .rejects.toThrow('ACCOUNT_NOT_ACTIVE');
    await expect(revokePublishingAccount(wsB, accountId, 'intruder'))
      .rejects.toThrow('ACCOUNT_CREDENTIAL_NOT_FOUND');
    await expect(bindSocialAccountToken(wsB, accountId, 'intruder', 'tiktok', {
      accessToken: 'tt-access-intruder', refreshToken: 'tt-refresh-intruder', expiresAt: null, scopes: [],
    })).rejects.toThrow('ACCOUNT_NOT_ACTIVE');

    // The owning workspace still holds an untouched, valid credential.
    const stored = await withWorkspaceTransaction<any>(wsA, (tx: any) =>
      tx.publishingAccountCredential.findUnique({ where: { workspaceId: wsA, accountId } }));
    expect(stored).not.toBeNull();
    const { decryptCredential } = await import('../src/api-integration-center/crypto.js');
    const payload = decryptCredential(stored, wsA, `publishing-account:${accountId}`);
    expect(payload.accessToken).toBe('tt-access-isolate');
  });
});
