/**
 * API Integration Center service layer.
 *
 * Rules enforced here:
 *  - every database access goes through a workspace-scoped transaction (RLS);
 *  - no secret is ever returned, logged or written to an audit payload;
 *  - CONNECTED is written only after a real probe from `adapters.ts` succeeded;
 *  - disabled providers and unimplemented adapters can never report CONNECTED.
 */
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { withWorkspaceTransaction } from '../../lib/db.js';
import { writeAuditEvent } from '../../lib/audit.js';
import { redactData } from '../../lib/redaction.js';
import { isKillSwitchActive } from '../../lib/security.js';
import { CHAT_PROVIDERS, ChatProviderError, type ChatProvider } from '../chat-providers.js';
import {
  getProviderDefinition,
  PROVIDER_DEFINITIONS,
  type ProviderDefinition,
  type ConnectionStatus,
} from './catalog.js';
import {
  decryptCredential,
  encryptCredential,
  credentialStoreAvailable,
} from './crypto.js';
import {
  buildAuthorizationUrl,
  classifyProviderFailure,
  exchangeAuthorizationCode,
  pkceChallenge,
  probeProvider,
  refreshAccessToken,
  type CredentialPayload,
  type PkceEncoding,
  type ProbeContext,
  type ProbeResult,
} from './adapters.js';
import { discoveryServerPath } from '../discovery.js';

import { accountRefreshDelayMs } from '../account-refresh-backoff.js';
import { bindYouTubeAccountToken } from '../youtube-account-binding.js';

const OAUTH_COOKIE = 'ugc_api_oauth';
const OAUTH_TTL_SECONDS = 10 * 60;
const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_BASE_COOLDOWN_MS = 30_000;
const CIRCUIT_MAX_COOLDOWN_MS = 15 * 60_000;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * OAuth providers require an absolute, registered redirect URI. Production
 * deployments must set API_INTEGRATIONS_OAUTH_BASE_URL; local loopback requests
 * may derive it from the validated request origin. User-supplied redirect
 * values are never accepted, preventing open redirects and host injection.
 */
function oauthRedirectUri(defaultPath: string, requestOrigin?: string): string {
  const configured = String(process.env.API_INTEGRATIONS_OAUTH_BASE_URL ?? '').trim();
  const rawBase = configured || String(requestOrigin ?? '').trim();
  if (!rawBase) throw new Error('OAUTH_REDIRECT_BASE_URL_REQUIRED');
  let base: URL;
  try {
    base = new URL(rawBase);
  } catch {
    throw new Error('INVALID_OAUTH_REDIRECT_BASE_URL');
  }
  if (base.pathname !== '/' || base.search || base.hash || base.username || base.password) throw new Error('INVALID_OAUTH_REDIRECT_BASE_URL');
  if (base.protocol !== 'https:' && !LOOPBACK_HOSTS.has(base.hostname)) throw new Error('INVALID_OAUTH_REDIRECT_BASE_URL');
  const target = new URL(defaultPath, base);
  if (target.origin !== base.origin || target.search || target.hash) throw new Error('INVALID_OAUTH_REDIRECT_BASE_URL');
  return target.toString();
}

/**
 * TikTok Desktop Login Kit is strictly opt-in: it stays off unless
 * TIKTOK_OAUTH_MODE=desktop, so the documented web flow (no PKCE, no loopback
 * restriction) remains the default and existing connections are unaffected.
 */
export type TikTokOAuthMode = 'web' | 'desktop';

export function tiktokOAuthMode(): TikTokOAuthMode {
  const raw = String(process.env.TIKTOK_OAUTH_MODE ?? '').trim().toLowerCase();
  if (raw === '' || raw === 'web') return 'web';
  if (raw === 'desktop') return 'desktop';
  // Fail closed: a typo must not silently downgrade to the web flow.
  throw new Error('INVALID_TIKTOK_OAUTH_MODE');
}

function isTiktokDesktop(providerKey: string): boolean {
  return providerKey === 'tiktok' && tiktokOAuthMode() === 'desktop';
}

/**
 * TikTok registers only absolute, static loopback redirect URIs that carry an
 * explicit port (e.g. `http://127.0.0.1:3000/api/...`). Derive it from the
 * request origin and fail closed rather than handing TikTok a URI it rejects.
 */
function desktopLoopbackRedirectUri(defaultPath: string, requestOrigin?: string): string {
  const uri = oauthRedirectUri(defaultPath, requestOrigin);
  const target = new URL(uri);
  if (!LOOPBACK_HOSTS.has(target.hostname) || !target.port) throw new Error('TIKTOK_DESKTOP_LOOPBACK_REQUIRED');
  return uri;
}

function pkceEncodingFor(providerKey: string): PkceEncoding {
  if (isTiktokDesktop(providerKey)) return 'hex';
  return getProviderDefinition(providerKey)?.oauth?.pkceEncoding ?? 'base64url';
}

/**
 * The encoding travels with the stored challenge, so a configuration change
 * between start and callback can never silently mismatch: verification reuses
 * whatever produced the value and fails closed on an unknown marker.
 */
function packChallenge(encoding: PkceEncoding, digest: string): string {
  return `${encoding}:${digest}`;
}

function unpackChallenge(stored: string): { encoding: PkceEncoding; digest: string } {
  const sep = stored.indexOf(':');
  if (sep > 0) {
    const encoding = stored.slice(0, sep);
    if (encoding === 'base64url' || encoding === 'hex') return { encoding, digest: stored.slice(sep + 1) };
  }
  return { encoding: 'base64url', digest: stored };
}

interface OAuthCookiePayload {
  state: string;
  verifier?: string | null;
  workspaceId: string;
}

/**
 * Dedicated OAuth cookie key. A dedicated secret is preferred; otherwise a
 * domain-separated subkey of SESSION_JWT_SECRET is derived so the raw session
 * signing key is never reused directly for a second purpose.
 */
function oauthCookieKey(): Buffer {
  const dedicated = String(process.env.OAUTH_COOKIE_SECRET ?? '').trim();
  if (dedicated.length >= 32) return Buffer.from(dedicated, 'utf8');
  const sessionSecret = String(process.env.SESSION_JWT_SECRET ?? '');
  if (!sessionSecret) throw new Error('OAUTH_COOKIE_MISMATCH');
  return createHmac('sha256', sessionSecret).update('ugc-oauth-cookie/v1').digest();
}

/** Sign the HttpOnly OAuth cookie so the callback can resolve its workspace without a user-supplied query value. */
function signOAuthCookie(payload: OAuthCookiePayload): string {
  const secret = oauthCookieKey();
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${signature}`;
}

/** Validate integrity before trusting any cookie content, including the workspace. */
export function readOAuthCookie(value: string | null): OAuthCookiePayload | null {
  if (!value) return null;
  const parts = value.split('.');
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  let secret: Buffer;
  try {
    secret = oauthCookieKey();
  } catch {
    return null;
  }
  if (!body || !signature) return null;
  const expected = createHmac('sha256', secret).update(body).digest('base64url');
  const actualBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  if (actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.state !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(parsed.state)) return null;
    if (typeof parsed.workspaceId !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(parsed.workspaceId)) return null;
    if (parsed.verifier !== undefined && parsed.verifier !== null && typeof parsed.verifier !== 'string') return null;
    return { state: parsed.state, verifier: parsed.verifier ?? null, workspaceId: parsed.workspaceId };
  } catch {
    return null;
  }
}

type OverrideContext = Partial<ProbeContext> | null;
let testContextOverride: OverrideContext = null;

/** Test-only injection point. Not reachable from any HTTP route. */
export function setProbeContextOverride(value: OverrideContext): void {
  if (process.env.NODE_ENV === 'production') throw new Error('PROBE_OVERRIDE_DISABLED_IN_PRODUCTION');
  testContextOverride = value;
}

function probeContext(extra: ProbeContext = {}): ProbeContext {
  return {
    mcpServerPath: discoveryServerPath(),
    ...(testContextOverride ?? {}),
    ...extra,
  };
}

function statusFromRow(row: any): ConnectionStatus {
  if (!row) return 'NOT_CONFIGURED';
  if (row.enabled === false) return 'DISABLED';
  const status = String(row.status ?? 'NOT_CONFIGURED');
  const allowed: ConnectionStatus[] = ['NOT_CONFIGURED', 'CONFIGURED', 'AUTH_REQUIRED', 'PERMISSION_MISSING', 'CONNECTED', 'TOKEN_EXPIRED', 'RATE_LIMITED', 'QUOTA_EXHAUSTED', 'PROVIDER_UNAVAILABLE', 'ADAPTER_NOT_IMPLEMENTED', 'DISABLED'];
  return allowed.includes(status as ConnectionStatus) ? status as ConnectionStatus : 'PROVIDER_UNAVAILABLE';
}

function publicConnection(row: any, def: ProviderDefinition, credential: any = null) {
  const source = credential ? 'workspace' : envCredentialSource(def);
  let status = statusFromRow(row);
  if (status === 'CONNECTED' && !credential && source === 'none' && def.authType !== 'none' && def.authType !== 'local') {
    status = 'CONFIGURED';
  }
  if (!def.liveAdapter && status !== 'DISABLED') status = 'ADAPTER_NOT_IMPLEMENTED';
  return {
    provider: def.key,
    status,
    enabled: row?.enabled !== false,
    credentialSource: source,
    credentialHint: credential?.hint ?? null,
    lastSuccessAt: row?.lastSuccessAt ?? null,
    lastFailureAt: row?.lastFailureAt ?? null,
    lastErrorCode: row?.lastErrorCode ?? null,
    lastErrorCategory: row?.lastErrorCategory ?? null,
    circuitState: row?.circuitState ?? 'CLOSED',
    cooldownUntil: row?.cooldownUntil ?? null,
    consecutiveFailures: row?.consecutiveFailures ?? 0,
    quota: row?.quota ?? { source: 'not_supplied_by_provider' },
    grantedScopes: Array.isArray(row?.grantedScopes) ? row.grantedScopes.map(String) : [],
    tokenExpiresAt: row?.tokenExpiresAt ?? credential?.expiresAt ?? null,
    connectedAt: row?.connectedAt ?? null,
  };
}

function envCredentialSource(def: ProviderDefinition): 'workspace' | 'environment' | 'none' {
  if (!def.envKeys.length) return 'none';
  const env = process.env;
  return def.envKeys.some((key) => String(env[key] ?? '').trim()) ? 'environment' : 'none';
}

function environmentPayload(def: ProviderDefinition): CredentialPayload {
  const env = process.env;
  const map: Record<string, Record<string, string>> = {
    youtube_google: { clientId: 'YOUTUBE_CLIENT_ID', clientSecret: 'YOUTUBE_CLIENT_SECRET', refreshToken: 'YOUTUBE_REFRESH_TOKEN' },
    youtube_analytics: { clientId: 'YOUTUBE_CLIENT_ID', clientSecret: 'YOUTUBE_CLIENT_SECRET', refreshToken: 'YOUTUBE_REFRESH_TOKEN' },
    tiktok: { clientKey: 'TIKTOK_CLIENT_KEY', clientSecret: 'TIKTOK_CLIENT_SECRET', refreshToken: 'TIKTOK_REFRESH_TOKEN' },
    instagram_meta: { appId: 'INSTAGRAM_APP_ID', appSecret: 'INSTAGRAM_APP_SECRET', accessToken: 'INSTAGRAM_ACCESS_TOKEN', userId: 'INSTAGRAM_USER_ID' },
    ollama_cloud: { apiKey: 'OLLAMA_API_KEY' },
  };
  const mapping = map[def.key] ?? {};
  const payload: CredentialPayload = {};
  for (const [target, source] of Object.entries(mapping)) {
    const value = String(env[source] ?? '').trim();
    if (value) payload[target] = value;
  }
  return payload;
}

async function resolveCredential(workspaceId: string, def: ProviderDefinition): Promise<{ payload: CredentialPayload; source: 'workspace' | 'environment' | 'none'; row: any | null }> {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const row: any = await tx.apiCredential.findUnique({ where: { workspaceId_providerKey: { workspaceId, providerKey: def.key } } });
    if (row) {
      // A tampered or non-decryptable credential is a distinct, fail-closed
      // error state. It must never be reported as a missing client id.
      return { payload: decryptCredential(row, workspaceId, def.key), source: 'workspace' as const, row };
    }
    const payload = environmentPayload(def);
    return { payload, source: Object.keys(payload).length ? 'environment' as const : 'none' as const, row: null };
  });
}

/**
 * Phase H bridge: publishing consumes the encrypted credential store without
 * redefining OAuth or credential lifecycle. The returned env map contains
 * secret values only in memory; it is never returned over HTTP or persisted.
 */
export type PublishingCredentialResolution = {
  source: 'workspace' | 'environment' | 'none';
  blocked: boolean;
  error?: 'PROVIDER_DISABLED' | 'NOT_CONFIGURED' | 'CREDENTIAL_DECRYPT_FAILED';
  env: Record<string, string>;
  rowId: string | null;
  revision?: string;
};

const PUBLISHING_PROVIDER_KEYS: Record<string, string> = {
  youtube: 'youtube_google',
  tiktok: 'tiktok',
  instagram: 'instagram_meta',
};

const PUBLISHING_PAYLOAD_TO_ENV: Record<string, Record<string, string>> = {
  youtube: {
    clientId: 'YOUTUBE_CLIENT_ID',
    clientSecret: 'YOUTUBE_CLIENT_SECRET',
    refreshToken: 'YOUTUBE_REFRESH_TOKEN',
  },
  tiktok: {
    clientKey: 'TIKTOK_CLIENT_KEY',
    clientSecret: 'TIKTOK_CLIENT_SECRET',
    refreshToken: 'TIKTOK_REFRESH_TOKEN',
  },
  instagram: {
    appId: 'INSTAGRAM_APP_ID',
    appSecret: 'INSTAGRAM_APP_SECRET',
    accessToken: 'INSTAGRAM_ACCESS_TOKEN',
    userId: 'INSTAGRAM_USER_ID',
  },
};

const PUBLISHING_REQUIRED_ENV: Record<string, readonly string[]> = {
  youtube: ['YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET', 'YOUTUBE_REFRESH_TOKEN'],
  tiktok: ['TIKTOK_CLIENT_KEY', 'TIKTOK_CLIENT_SECRET', 'TIKTOK_REFRESH_TOKEN'],
  instagram: ['INSTAGRAM_ACCESS_TOKEN', 'INSTAGRAM_USER_ID', 'INSTAGRAM_APP_ID', 'INSTAGRAM_APP_SECRET'],
};

export interface PublishingTokenRefresh {
  accessToken?: string;
  refreshToken?: string;
  expiresIn?: number;
  tokenType?: string;
  scopes?: string[];
}

/** Persist a REAL token-endpoint refresh, never a fabricated or probed status. */
export async function persistPublishingTokenRefresh(
  workspaceId: string,
  platform: string,
  tokens: PublishingTokenRefresh,
  expectedRevision?: string,
): Promise<void> {
  const providerKey = PUBLISHING_PROVIDER_KEYS[platform];
  if (!providerKey) return;
  await withWorkspaceTransaction(workspaceId, async (tx) => {
    const row: any = await tx.apiCredential.findUnique({
      where: { workspaceId_providerKey: { workspaceId, providerKey } },
    });
    if (!expectedRevision) return;
    if (!row || row.iv !== expectedRevision) throw new Error('CREDENTIAL_CHANGED_DURING_REFRESH');
    let payload: Record<string, unknown>;
    try {
      payload = decryptCredential(row, workspaceId, providerKey) as Record<string, unknown>;
    } catch {
      return;
    }
    let changed = false;
    if (platform === 'youtube' || platform === 'tiktok') {
      if (tokens.refreshToken) { payload.refreshToken = tokens.refreshToken; changed = true; }
    } else if (platform === 'instagram') {
      if (tokens.accessToken) { payload.accessToken = tokens.accessToken; changed = true; }
    }
    if (!changed) return;
    const encrypted = encryptCredential(payload, workspaceId, providerKey);
    const expiresAt = Number.isFinite(tokens.expiresIn) && Number(tokens.expiresIn) > 0
      ? new Date(Date.now() + Number(tokens.expiresIn) * 1000)
      : null;
    const updated = await tx.apiCredential.updateMany({
      where: { id: row.id, workspaceId, providerKey, ciphertext: row.ciphertext, iv: row.iv, tag: row.tag },
      data: { ...encrypted, ...(expiresAt ? { expiresAt } : {}) },
    });
    if (updated.count !== 1) throw new Error('CREDENTIAL_CHANGED_DURING_REFRESH');
    const connection: any = await tx.apiConnection.findUnique({
      where: { workspaceId_providerKey: { workspaceId, providerKey } },
    });
    if (connection) {
      await tx.apiConnection.update({
        where: { id: connection.id },
        data: {
          // A token refresh is configuration work, not a live verification.
          status: connection.status === 'CONNECTED' ? 'CONNECTED' : 'CONFIGURED',
          ...(expiresAt ? { tokenExpiresAt: expiresAt } : {}),
          ...(tokens.scopes?.length ? { grantedScopes: tokens.scopes.map(String) } : {}),
        },
      });
    }
  });
}

export async function resolvePublishingCredentials(
  workspaceId: string,
  platform: string,
): Promise<PublishingCredentialResolution> {
  const providerKey = PUBLISHING_PROVIDER_KEYS[platform];
  const required = PUBLISHING_REQUIRED_ENV[platform] ?? [];
  if (!providerKey || !required.length) return { source: 'none', blocked: false, env: {}, rowId: null };

  const resolved = await withWorkspaceTransaction(workspaceId, async (tx) => {
    const row: any = await tx.apiCredential.findUnique({
      where: { workspaceId_providerKey: { workspaceId, providerKey } },
    });
    const connection = await tx.apiConnection.findUnique({ where: { workspaceId_providerKey: { workspaceId, providerKey } } });
    if (connection?.enabled === false) return { row, payload: null, blocked: true, error: 'PROVIDER_DISABLED' as const };
    if (connection && !row) return { row, payload: null, blocked: true, error: 'NOT_CONFIGURED' as const };
    if (!row) return { row: null as any | null, payload: null as Record<string, unknown> | null, blocked: false };
    try {
      return { row, payload: decryptCredential(row, workspaceId, providerKey) as Record<string, unknown>, blocked: false };
    } catch {
      // A tampered workspace credential must never silently fall back to env.
      return { row, payload: null as Record<string, unknown> | null, blocked: true, error: 'CREDENTIAL_DECRYPT_FAILED' as const };
    }
  });

  if (resolved.blocked) return { source: 'none', blocked: true, error: resolved.error, env: {}, rowId: resolved.row?.id ?? null };
  if (resolved.row) {
    const mapping = PUBLISHING_PAYLOAD_TO_ENV[platform];
    const env: Record<string, string> = {};
    for (const [payloadKey, envKey] of Object.entries(mapping)) {
      const value = resolved.payload?.[payloadKey];
      if (typeof value === 'string' && value.trim()) env[envKey] = value.trim();
    }
    return { source: 'workspace', blocked: false, env, rowId: resolved.row.id, revision: resolved.row.iv };
  }

  const env: Record<string, string> = {};
  for (const key of required) {
    const value = String(process.env[key] ?? '').trim();
    if (value) env[key] = value;
  }
  return { source: Object.keys(env).length ? 'environment' : 'none', blocked: false, env, rowId: null };
}

async function writeEvent(workspaceId: string, providerKey: string, type: string, actor: string | null, outcome: string, details: Record<string, unknown> = {}, tx?: any): Promise<void> {
  const safe = redactData(details) as Record<string, unknown>;
  const persist = async (store: any) => {
    await store.apiIntegrationEvent.create({
      data: {
        workspaceId,
        providerKey,
        type,
        actor,
        outcome,
        errorCode: typeof safe.errorCode === 'string' ? safe.errorCode.slice(0, 120) : null,
        errorCategory: typeof safe.errorCategory === 'string' ? safe.errorCategory.slice(0, 120) : null,
        details: safe,
      },
    });
    await writeAuditEvent({ workspaceId, userId: actor, type: `api_integration_${type}`, actor, data: safe, tx: store });
  };
  if (tx) await persist(tx);
  else await withWorkspaceTransaction(workspaceId, persist);
}

export async function ensureApiIntegrationDepartment(workspaceId: string): Promise<{ department: any; agent: any }> {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    let department: any = await tx.department.findUnique({ where: { workspaceId_key: { workspaceId, key: 'api_integration' } } });
    let createdDepartment = false;
    if (!department) {
      createdDepartment = true;
      department = await tx.department.create({
        data: {
          workspaceId,
          key: 'api_integration',
          name: 'API Integration Department',
          description: 'Provider registry, connection health, OAuth lifecycle, credentials, quotas and audit reporting. Reports to CEO/COO.',
          parentKey: 'security',
          allowedTools: ['read_provider_status', 'test_connection', 'read_audit_log'],
          maxConcurrency: 2,
          budgetLimit: 1000,
        },
      });
    }
    const agentName = 'API Integration Lead';
    let agent: any = await tx.agentDefinition.findFirst({ where: { workspaceId, name: agentName } });
    if (!agent) {
      agent = await tx.agentDefinition.create({
        data: { workspaceId, name: agentName, role: 'api_integration', capabilities: ['read_provider_status', 'test_connection', 'read_audit_log'], enabled: true },
      });
    }
    if (createdDepartment) await writeEvent(workspaceId, 'api_integration', 'department_ensured', null, 'ok', { departmentId: department.id }, tx);
    return { department, agent };
  });
}

export async function readApiIntegrationDepartment(workspaceId: string) {
  return withWorkspaceTransaction(workspaceId, async (tx) => ({
    department: await tx.department.findUnique({ where: { workspaceId_key: { workspaceId, key: 'api_integration' } } }),
    agent: await tx.agentDefinition.findFirst({ where: { workspaceId, name: 'API Integration Lead' } }),
  }));
}

export async function listChatProviders(workspaceId: string) {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const keys = Object.keys(CHAT_PROVIDERS);
    const [connections, credentials] = await Promise.all([
      tx.apiConnection.findMany({ where: { workspaceId, providerKey: { in: keys } } }),
      tx.apiCredential.findMany({
        where: { workspaceId, providerKey: { in: keys } }, select: { providerKey: true },
      }),
    ]);
    return Object.entries(CHAT_PROVIDERS).map(([key, provider]) => ({
      key,
      name: provider.name,
      model: provider.model,
      portal: provider.portal,
      enabled: connections.find((row: { providerKey: string; enabled: boolean }) => row.providerKey === key)?.enabled !== false,
      configured: credentials.some((row: { providerKey: string }) => row.providerKey === key),
    }));
  });
}

export async function loadChatKey(workspaceId: string, providerKey: ChatProvider): Promise<string> {
  if (!credentialStoreAvailable()) throw new ChatProviderError('CREDENTIAL_STORE_NOT_CONFIGURED', 503);
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    if (await isKillSwitchActive(workspaceId, tx)) throw new ChatProviderError('KILL_SWITCH_ACTIVE', 409);
    const where = { workspaceId_providerKey: { workspaceId, providerKey } };
    const [connection, credential] = await Promise.all([
      tx.apiConnection.findUnique({ where }), tx.apiCredential.findUnique({ where }),
    ]);
    if (connection?.enabled === false) throw new ChatProviderError('CHAT_PROVIDER_DISABLED', 409);
    if (!credential) throw new ChatProviderError('CHAT_PROVIDER_NOT_CONFIGURED', 409);
    try {
      const { apiKey } = decryptCredential(credential, workspaceId, providerKey);
      if (typeof apiKey === 'string' && apiKey) return apiKey;
    } catch {
      throw new ChatProviderError('CREDENTIAL_DECRYPT_FAILED', 503);
    }
    throw new ChatProviderError('CHAT_PROVIDER_NOT_CONFIGURED', 409);
  });
}

export async function listProviders(workspaceId: string) {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const rows: any[] = await tx.apiConnection.findMany({ where: { workspaceId } });
    const credentials: any[] = await tx.apiCredential.findMany({ where: { workspaceId } });
    const byKey = new Map(rows.map((row) => [row.providerKey, row]));
    const credentialByKey = new Map(credentials.map((row) => [row.providerKey, row]));
    const providers = PROVIDER_DEFINITIONS.map((def) => {
      const row = byKey.get(def.key) ?? null;
      const credential = credentialByKey.get(def.key) ?? null;
      return {
        ...def,
        connection: publicConnection(row, def, credential),
        credentialStoreAvailable: credentialStoreAvailable(),
      };
    });
    return {
      providers,
      credentialStoreAvailable: credentialStoreAvailable(),
      statuses: PROVIDER_DEFINITIONS.map((p) => p.key),
      department: 'api_integration',
    };
  });
}

export async function getProviderDetail(workspaceId: string, providerKey: string) {
  const def = getProviderDefinition(providerKey);
  if (!def) return null;
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const row: any = await tx.apiConnection.findUnique({ where: { workspaceId_providerKey: { workspaceId, providerKey } } });
    const credential: any = await tx.apiCredential.findUnique({ where: { workspaceId_providerKey: { workspaceId, providerKey } } });
    const events: any[] = await tx.apiIntegrationEvent.findMany({
      where: { workspaceId, providerKey },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return {
      ...def,
      connection: publicConnection(row, def, credential),
      credentialStoreAvailable: credentialStoreAvailable(),
      history: events.map((event) => ({
        id: event.id,
        type: event.type,
        actor: event.actor,
        outcome: event.outcome,
        errorCode: event.errorCode,
        errorCategory: event.errorCategory,
        createdAt: event.createdAt,
      })),
    };
  });
}

export async function listHistory(workspaceId: string, providerKey: string, limit = 100) {
  const def = getProviderDefinition(providerKey);
  if (!def) return null;
  const take = Math.max(1, Math.min(200, Math.floor(Number(limit) || 100)));
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const rows: any[] = await tx.apiIntegrationEvent.findMany({ where: { workspaceId, providerKey }, orderBy: { createdAt: 'desc' }, take });
    return { events: rows.map((event) => ({ id: event.id, type: event.type, actor: event.actor, outcome: event.outcome, errorCode: event.errorCode, errorCategory: event.errorCategory, createdAt: event.createdAt, details: event.details ?? null })) };
  });
}

export async function saveCredentials(workspaceId: string, providerKey: string, body: Record<string, unknown>, actor: string) {
  const def = getProviderDefinition(providerKey);
  if (!def) return null;
  if (!credentialStoreAvailable()) throw new Error('CREDENTIAL_STORE_NOT_CONFIGURED');
  if (def.credentialFields.length === 0) throw new Error('PROVIDER_HAS_NO_CREDENTIAL_FIELDS');
  if (Object.hasOwn(CHAT_PROVIDERS, providerKey) && (typeof body.apiKey !== 'string'
    || !/^[\x21-\x7e]{8,512}$/.test(body.apiKey.trim()))) throw new Error('INVALID_INPUT');


  const payload: CredentialPayload = {};
  for (const field of def.credentialFields) {
    const raw = body[field.key];
    if (field.required && (raw === undefined || raw === null || String(raw).trim() === '')) throw new Error(`MISSING_FIELD_${field.key.toUpperCase()}`);
    if (raw !== undefined && raw !== null) payload[field.key] = String(raw).trim();
  }
  const encrypted = encryptCredential(payload, workspaceId, providerKey);
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const existing: any = await tx.apiConnection.findUnique({ where: { workspaceId_providerKey: { workspaceId, providerKey } } });
    const credential: any = await tx.apiCredential.upsert({
      where: { workspaceId_providerKey: { workspaceId, providerKey } },
      create: { workspaceId, providerKey, kind: def.oauth ? 'OAUTH' : def.authType === 'api_key' ? 'API_KEY' : 'TOKEN', ...encrypted, expiresAt: null },
      update: { kind: def.oauth ? 'OAUTH' : def.authType === 'api_key' ? 'API_KEY' : 'TOKEN', ...encrypted, expiresAt: null },
    });
    const stillEnabled = existing?.enabled !== false;
    const status: ConnectionStatus = stillEnabled ? 'CONFIGURED' : 'DISABLED';
    const connection: any = await tx.apiConnection.upsert({
      where: { workspaceId_providerKey: { workspaceId, providerKey } },
      create: { workspaceId, providerKey, status, enabled: stillEnabled, credentialId: credential.id, consecutiveFailures: 0, circuitState: 'CLOSED', cooldownUntil: null, lastErrorCode: null, lastErrorCategory: null, connectedAt: null, grantedScopes: [] },
      update: { status, credentialId: credential.id, consecutiveFailures: 0, circuitState: 'CLOSED', cooldownUntil: null, lastErrorCode: null, lastErrorCategory: null, connectedAt: null, quota: null },
    });
    await writeEvent(workspaceId, providerKey, 'credentials_saved', actor, 'ok', { hint: encrypted.hint, status }, tx);
    return { ...def, connection: publicConnection(connection, def, credential) };
  });
}

function circuitBackoff(failures: number): number {
  return Math.min(CIRCUIT_MAX_COOLDOWN_MS, CIRCUIT_BASE_COOLDOWN_MS * Math.pow(2, Math.max(0, failures - CIRCUIT_FAILURE_THRESHOLD)));
}

export async function testConnection(workspaceId: string, providerKey: string, actor: string, extra: ProbeContext = {}) {
  const def = getProviderDefinition(providerKey);
  if (!def) return null;
  const now = extra.now ?? new Date();
  const current = await withWorkspaceTransaction(workspaceId, async (tx) => {
    const row: any = await tx.apiConnection.findUnique({ where: { workspaceId_providerKey: { workspaceId, providerKey } } });
    return row;
  });

  if (current?.enabled === false) {
    const blocked = probe('DISABLED', { errorCode: 'PROVIDER_DISABLED', errorCategory: 'configuration' });
    await recordProbeOutcome(workspaceId, def, current, blocked, actor, now);
    return { status: 'DISABLED', errorCode: 'PROVIDER_DISABLED', retryable: false, cooldown: false };
  }
  if (current?.circuitState === 'OPEN' && current.cooldownUntil && new Date(current.cooldownUntil).getTime() > now.getTime()) {
    await writeEvent(workspaceId, providerKey, 'test_blocked', actor, 'cooldown', { errorCode: 'PROVIDER_COOLDOWN' });
    return { status: 'PROVIDER_UNAVAILABLE', errorCode: 'PROVIDER_COOLDOWN', retryable: false, cooldown: true };
  }

  if (Object.hasOwn(CHAT_PROVIDERS, providerKey)
    && await withWorkspaceTransaction(workspaceId, (tx) => isKillSwitchActive(workspaceId, tx))) {
    return { status: 'DISABLED', errorCode: 'KILL_SWITCH_ACTIVE', retryable: false, cooldown: false };
  }
  const resolved = await resolveCredential(workspaceId, def);
  if (!def.liveAdapter) {
    const blocked = probe('ADAPTER_NOT_IMPLEMENTED', { errorCode: 'ADAPTER_NOT_IMPLEMENTED', errorCategory: 'capability' });
    await recordProbeOutcome(workspaceId, def, current, blocked, actor, now);
    return { status: blocked.status, errorCode: blocked.errorCode, retryable: false, cooldown: false };
  }
  if (!resolved.payload || Object.keys(resolved.payload).length === 0) {
    const blocked = def.authType === 'local' || def.authType === 'none'
      ? probe('PROVIDER_UNAVAILABLE', { errorCode: 'PROVIDER_NOT_CONFIGURED', errorCategory: 'configuration' })
      : probe('AUTH_REQUIRED', { errorCode: 'AUTH_REQUIRED', errorCategory: 'auth' });
    await recordProbeOutcome(workspaceId, def, current, blocked, actor, now);
    return { status: blocked.status, errorCode: blocked.errorCode, retryable: false, cooldown: false };
  }

  const result = await probeProvider(providerKey, resolved.payload, probeContext(extra));
  await recordProbeOutcome(workspaceId, def, current, result, actor, now);

  // Persist refreshed OAuth tokens only after a real token endpoint response.
  if (result.status === 'CONNECTED' && resolved.source === 'workspace' && resolved.row && def.oauth) {
    const updated = encryptCredential(resolved.payload, workspaceId, providerKey);
    await withWorkspaceTransaction(workspaceId, (tx) => tx.apiCredential.update({
      where: { id: resolved.row.id },
      data: { ...updated, expiresAt: resolved.payload.expiresAt ? new Date(String(resolved.payload.expiresAt)) : null },
    }));
  }
  return {
    status: result.status,
    errorCode: result.errorCode,
    errorCategory: result.errorCategory,
    retryable: result.retryable,
    cooldown: false,
    detail: result.detail,
  };
}

function probe(status: ConnectionStatus, options: Partial<Omit<ProbeResult, 'status'>> = {}): ProbeResult {
  return { status, errorCode: null, errorCategory: null, retryable: false, quota: null, grantedScopes: [], tokenExpiresAt: null, detail: null, ...options };
}

async function recordProbeOutcome(workspaceId: string, def: ProviderDefinition, row: any, result: ProbeResult, actor: string, now: Date): Promise<void> {
  const connected = result.status === 'CONNECTED';
  const failures = connected ? 0 : Number(row?.consecutiveFailures ?? 0) + 1;
  const open = !connected && failures >= CIRCUIT_FAILURE_THRESHOLD;
  const cooldownUntil = open ? new Date(now.getTime() + circuitBackoff(failures)) : connected ? null : row?.cooldownUntil ?? null;
  await withWorkspaceTransaction(workspaceId, async (tx) => {
    await tx.apiConnection.upsert({
      where: { workspaceId_providerKey: { workspaceId, providerKey: def.key } },
      create: {
        workspaceId,
        providerKey: def.key,
        status: result.status,
        enabled: row?.enabled !== false,
        consecutiveFailures: failures,
        circuitState: open ? 'OPEN' : connected ? 'CLOSED' : row?.circuitState ?? 'CLOSED',
        cooldownUntil,
        lastSuccessAt: connected ? now : row?.lastSuccessAt ?? null,
        lastFailureAt: connected ? row?.lastFailureAt ?? null : now,
        lastErrorCode: connected ? null : result.errorCode,
        lastErrorCategory: connected ? null : result.errorCategory,
        quota: result.quota ?? row?.quota ?? null,
        grantedScopes: result.grantedScopes ?? [],
        tokenExpiresAt: result.tokenExpiresAt ? new Date(result.tokenExpiresAt) : row?.tokenExpiresAt ?? null,
        connectedAt: connected ? now : row?.connectedAt ?? null,
      },
      update: {
        status: result.status,
        consecutiveFailures: failures,
        circuitState: open ? 'OPEN' : connected ? 'CLOSED' : row?.circuitState ?? 'CLOSED',
        cooldownUntil,
        lastSuccessAt: connected ? now : row?.lastSuccessAt ?? null,
        lastFailureAt: connected ? row?.lastFailureAt ?? null : now,
        lastErrorCode: connected ? null : result.errorCode,
        lastErrorCategory: connected ? null : result.errorCategory,
        quota: result.quota ?? row?.quota ?? null,
        grantedScopes: result.grantedScopes ?? [],
        tokenExpiresAt: result.tokenExpiresAt ? new Date(result.tokenExpiresAt) : row?.tokenExpiresAt ?? null,
        connectedAt: connected ? now : row?.connectedAt ?? null,
      },
    });
    await writeEvent(workspaceId, def.key, connected ? 'test_succeeded' : 'test_failed', actor, connected ? 'connected' : result.status, {
      errorCode: result.errorCode,
      errorCategory: result.errorCategory,
      detail: result.detail,
    }, tx);
  });
}

export async function refreshConnection(workspaceId: string, providerKey: string, actor: string, extra: ProbeContext = {}) {
  const def = getProviderDefinition(providerKey);
  if (!def?.oauth) return null;
  const resolved = await resolveCredential(workspaceId, def);
  if (resolved.source !== 'workspace') throw new Error('NO_STORED_OAUTH_CREDENTIAL');
  const refreshToken = String(resolved.payload.refreshToken ?? '').trim();
  if (!refreshToken) throw new Error('NO_REFRESH_TOKEN');
  const token = await refreshAccessToken(def, {
    refreshToken,
    clientId: String(resolved.payload.clientId ?? resolved.payload.clientKey ?? resolved.payload.appId ?? ''),
    clientSecret: String(resolved.payload.clientSecret ?? resolved.payload.appSecret ?? ''),
  }, probeContext(extra));
  resolved.payload.accessToken = token.accessToken;
  if (token.refreshToken) resolved.payload.refreshToken = token.refreshToken;
  resolved.payload.expiresAt = token.expiresAt;
  const encrypted = encryptCredential(resolved.payload, workspaceId, providerKey);
  await withWorkspaceTransaction(workspaceId, async (tx) => {
    const updated = await tx.apiCredential.updateMany({
      where: { id: resolved.row.id, workspaceId, providerKey, ciphertext: resolved.row.ciphertext, iv: resolved.row.iv, tag: resolved.row.tag },
      data: { ...encrypted, expiresAt: token.expiresAt ? new Date(token.expiresAt) : null },
    });
    if (updated.count !== 1) throw new Error('CREDENTIAL_CHANGED_DURING_REFRESH');
    await tx.apiConnection.upsert({
      where: { workspaceId_providerKey: { workspaceId, providerKey } },
      create: { workspaceId, providerKey, status: 'CONFIGURED', credentialId: resolved.row.id, tokenExpiresAt: token.expiresAt ? new Date(token.expiresAt) : null, grantedScopes: token.scopes },
      update: { status: 'CONFIGURED', tokenExpiresAt: token.expiresAt ? new Date(token.expiresAt) : null, lastErrorCode: null, lastErrorCategory: null, consecutiveFailures: 0, circuitState: 'CLOSED', cooldownUntil: null, grantedScopes: token.scopes },
    });
    await writeEvent(workspaceId, providerKey, 'token_refreshed', actor, 'ok', { expiresAt: token.expiresAt, scopes: token.scopes }, tx);
  });
  return { status: 'CONFIGURED', tokenExpiresAt: token.expiresAt };
}

export async function setProviderEnabled(workspaceId: string, providerKey: string, enabled: boolean, actor: string) {
  const def = getProviderDefinition(providerKey);
  if (!def) return null;
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const credential: any = await tx.apiCredential.findUnique({ where: { workspaceId_providerKey: { workspaceId, providerKey } } });
    const status: ConnectionStatus = !enabled
      ? 'DISABLED'
      : credential ? 'CONFIGURED' : 'NOT_CONFIGURED';
    const connection: any = await tx.apiConnection.upsert({
      where: { workspaceId_providerKey: { workspaceId, providerKey } },
      create: { workspaceId, providerKey, status, enabled, credentialId: credential?.id ?? null },
      update: { status, enabled, credentialId: credential?.id ?? null },
    });
    await writeEvent(workspaceId, providerKey, enabled ? 'enabled' : 'disabled', actor, enabled ? 'ok' : 'disabled', { status }, tx);
    return { ...def, connection: publicConnection(connection, def, credential) };
  });
}

export async function disconnectProvider(workspaceId: string, providerKey: string, actor: string) {
  const def = getProviderDefinition(providerKey);
  if (!def) return null;
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    await tx.apiCredential.deleteMany({ where: { workspaceId, providerKey } });
    const connection: any = await tx.apiConnection.upsert({
      where: { workspaceId_providerKey: { workspaceId, providerKey } },
      create: { workspaceId, providerKey, status: 'NOT_CONFIGURED', enabled: true, credentialId: null },
      update: { status: 'NOT_CONFIGURED', credentialId: null, connectedAt: null, tokenExpiresAt: null, lastErrorCode: null, lastErrorCategory: null, consecutiveFailures: 0, circuitState: 'CLOSED', cooldownUntil: null, grantedScopes: [] },
    });
    await writeEvent(workspaceId, providerKey, 'disconnected', actor, 'ok', { status: 'NOT_CONFIGURED' }, tx);
    return { ...def, connection: publicConnection(connection, def, null) };
  });
}

export interface OAuthStartResult {
  authorizationUrl: string;
  redirectUri: string;
  state: string;
  expiresAt: string;
  cookie: string;
}

/** Absolute URI the user must register in the provider's developer portal. */
export function oauthRedirectUriFor(providerKey: string, requestOrigin?: string): string | null {
  const def = getProviderDefinition(providerKey);
  if (!def?.oauth) return null;
  return oauthRedirectUri(def.oauth.defaultRedirectPath, requestOrigin);
}

export async function startOAuth(workspaceId: string, providerKey: string, userId: string, requestOrigin?: string, publishingAccountId?: string): Promise<OAuthStartResult | null> {
  const def = getProviderDefinition(providerKey);
  if (!def?.oauth) return null;
  const resolved = await resolveCredential(workspaceId, def);
  const clientId = String(resolved.payload.clientId ?? resolved.payload.clientKey ?? resolved.payload.appId ?? '').trim();
  if (!clientId) throw new Error('OAUTH_CLIENT_ID_REQUIRED');
  const desktop = isTiktokDesktop(providerKey);
  const state = randomBytes(24).toString('base64url');
  // TikTok's Desktop Login Kit requires a fresh PKCE pair on every request.
  const pkce = desktop || def.oauth.pkce;
  const verifier = pkce ? randomBytes(32).toString('base64url') : null;
  const encoding = pkce ? pkceEncodingFor(providerKey) : 'base64url';
  const digest = verifier ? pkceChallenge(verifier, encoding) : null;
  const challenge = digest ? packChallenge(encoding, digest) : null;
  const expiresAt = new Date(Date.now() + OAUTH_TTL_SECONDS * 1000);
  const targetRedirect = desktop
    ? desktopLoopbackRedirectUri(def.oauth.defaultRedirectPath, requestOrigin)
    : oauthRedirectUri(def.oauth.defaultRedirectPath, requestOrigin);
  await withWorkspaceTransaction(workspaceId, async (tx) => {
    if (publishingAccountId) {
      const platform=providerKey==='youtube_google'?'youtube':providerKey==='tiktok'?'tiktok':providerKey==='instagram_meta'?'instagram':null;
      if (!platform || !await tx.publishingAccount.findFirst({where:{workspaceId,id:publishingAccountId,platform,status:'ACTIVE'}})) throw new Error('ACCOUNT_NOT_ACTIVE');
    }
    await tx.oAuthAuthorization.create({
      data: {
        publishingAccountId: publishingAccountId ?? null,
        stateHash: createHash('sha256').update(state).digest('hex'),
        workspaceId,
        providerKey,
        userId,
        codeChallenge: challenge,
        redirectUri: targetRedirect,
        scopes: def.oauth!.scopes.join(' '),
        expiresAt,
      },
    });
    await writeEvent(workspaceId, providerKey, 'oauth_started', userId, 'ok', { expiresAt: expiresAt.toISOString(), pkce: Boolean(challenge) }, tx);
  });
  const authorizationUrl = buildAuthorizationUrl(def, { clientId, redirectUri: targetRedirect, state, codeChallenge: digest, pkce });
  const cookieValue = signOAuthCookie({ state, verifier, workspaceId });
  return {
    authorizationUrl,
    redirectUri: targetRedirect,
    state,
    expiresAt: expiresAt.toISOString(),
    cookie: `${OAUTH_COOKIE}=${cookieValue}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${OAUTH_TTL_SECONDS}`,
  };
}

export function oauthCookieName(): string {
  return OAUTH_COOKIE;
}

export async function completeOAuth(workspaceId: string, providerKey: string, state: string, code: string, cookieValue: string | null, actor: string) {
  const def = getProviderDefinition(providerKey);
  if (!def?.oauth) return null;
  const stateHash = createHash('sha256').update(String(state)).digest('hex');
  const now = new Date();
  let record: any = null;
  await withWorkspaceTransaction(workspaceId, async (tx) => {
    record = await tx.oAuthAuthorization.findUnique({ where: { stateHash } });
    if (!record || record.consumedAt || record.expiresAt <= now || record.workspaceId !== workspaceId || record.providerKey !== providerKey || record.userId !== actor) {
      record = null;
    }
  });
  if (!record) throw new Error('INVALID_OAUTH_STATE');

  const cookie = readOAuthCookie(cookieValue);
  if (!cookie || cookie.state !== state || cookie.workspaceId !== workspaceId) throw new Error('OAUTH_COOKIE_MISMATCH');
  if (record.codeChallenge) {
    const { encoding, digest } = unpackChallenge(record.codeChallenge);
    if (!cookie.verifier || pkceChallenge(cookie.verifier, encoding) !== digest) throw new Error('PKCE_VERIFICATION_FAILED');
  }

  // Consume only after all local validations succeeded. This prevents a
  // session holder without the matching cookie/PKCE verifier from burning a
  // legitimate authorization state before the real callback arrives.
  await withWorkspaceTransaction(workspaceId, async (tx) => {
    const consumed = await tx.oAuthAuthorization.updateMany({
      where: { id: record.id, workspaceId, providerKey, userId: actor, consumedAt: null, expiresAt: { gt: new Date() } },
      data: { consumedAt: new Date() },
    });
    if (consumed.count !== 1) throw new Error('INVALID_OAUTH_STATE');
  });

  const resolved = await resolveCredential(workspaceId, def);
  let token = await exchangeAuthorizationCode(def, {
    code: String(code),
    clientId: String(resolved.payload.clientId ?? resolved.payload.clientKey ?? resolved.payload.appId ?? ''),
    clientSecret: String(resolved.payload.clientSecret ?? resolved.payload.appSecret ?? ''),
    redirectUri: record.redirectUri,
    codeVerifier: cookie.verifier ?? null,
    pkce: Boolean(record.codeChallenge),
  }, probeContext());

  if(record.publishingAccountId && providerKey==='instagram_meta'){
    const exchanged=await refreshAccessToken(def,{refreshToken:token.accessToken,clientId:String(resolved.payload.appId??resolved.payload.clientId??''),clientSecret:String(resolved.payload.appSecret??resolved.payload.clientSecret??'')},probeContext());
    token={...exchanged,scopes:exchanged.scopes.length?exchanged.scopes:token.scopes};
  }
  if (!credentialStoreAvailable()) throw new Error('CREDENTIAL_STORE_NOT_CONFIGURED');
  const payload: CredentialPayload = {
    ...resolved.payload,
    accessToken: token.accessToken,
    refreshToken: token.refreshToken ?? '',
    expiresAt: token.expiresAt,
    scopes: token.scopes,
  };
  if (record.publishingAccountId) {
    const accountToken={accessToken:token.accessToken,refreshToken:token.refreshToken ?? '',expiresAt:token.expiresAt,scopes:token.scopes};
    const platform=providerKey==='tiktok'?'tiktok':providerKey==='instagram_meta'?'instagram':null;
    if(providerKey!=='youtube_google' && !platform)throw new Error('INVALID_ACCOUNT_PROVIDER');
    const bound=platform
      ? await (await import('../social-account-binding.js')).bindSocialAccountToken(workspaceId,record.publishingAccountId,actor,platform,accountToken,probeContext().fetchImpl)
      : await bindYouTubeAccountToken(workspaceId,record.publishingAccountId,actor,accountToken,probeContext().fetchImpl);
    return {...def, account:bound, connection:{status:'CONFIGURED',tokenExpiresAt:token.expiresAt}};
  }
  const encrypted = encryptCredential(payload, workspaceId, providerKey);
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const credential: any = await tx.apiCredential.upsert({
      where: { workspaceId_providerKey: { workspaceId, providerKey } },
      create: { workspaceId, providerKey, kind: 'OAUTH', ...encrypted, expiresAt: token.expiresAt ? new Date(token.expiresAt) : null },
      update: { kind: 'OAUTH', ...encrypted, expiresAt: token.expiresAt ? new Date(token.expiresAt) : null },
    });
    const connection: any = await tx.apiConnection.upsert({
      where: { workspaceId_providerKey: { workspaceId, providerKey } },
      create: { workspaceId, providerKey, status: 'CONFIGURED', enabled: true, credentialId: credential.id, grantedScopes: token.scopes, tokenExpiresAt: token.expiresAt ? new Date(token.expiresAt) : null },
      update: { status: 'CONFIGURED', credentialId: credential.id, grantedScopes: token.scopes, tokenExpiresAt: token.expiresAt ? new Date(token.expiresAt) : null, connectedAt: null, consecutiveFailures: 0, circuitState: 'CLOSED', cooldownUntil: null },
    });
    await writeEvent(workspaceId, providerKey, 'oauth_completed', actor, 'configured', { expiresAt: token.expiresAt, scopes: token.scopes }, tx);
    return { ...def, connection: publicConnection(connection, def, credential) };
  });
}

export async function getHealthSummary(workspaceId: string) {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const rows: any[] = await tx.apiConnection.findMany({ where: { workspaceId } });
    const byStatus: Record<string, number> = {};
    for (const row of rows) byStatus[statusFromRow(row)] = (byStatus[statusFromRow(row)] ?? 0) + 1;
    const stored = new Set(rows.map((row) => row.providerKey));
    const missing = PROVIDER_DEFINITIONS.filter((def) => !stored.has(def.key)).length;
    if (missing > 0) byStatus.NOT_CONFIGURED = (byStatus.NOT_CONFIGURED ?? 0) + missing;
    const recentFailures: any[] = await tx.apiIntegrationEvent.findMany({
      where: { workspaceId, type: 'test_failed' },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
    return {
      credentialStoreAvailable: credentialStoreAvailable(),
      providersTotal: PROVIDER_DEFINITIONS.length,
      byStatus,
      openCircuits: rows.filter((row) => row.circuitState === 'OPEN').length,
      lastSuccessAt: rows.reduce<string | null>((latest, row) => {
        const value = row.lastSuccessAt ? new Date(row.lastSuccessAt).toISOString() : null;
        return value && (!latest || value > latest) ? value : latest;
      }, null),
      recentFailures: recentFailures.map((event) => ({ provider: event.providerKey, errorCode: event.errorCode, createdAt: event.createdAt })),
    };
  });
}

/** Exported for deterministic unit tests of error classification. */
export { classifyProviderFailure };

/** Refresh only the selected, previously verified YouTube account. */
export async function refreshYouTubeAccount(workspaceId:string, accountId:string, actor:string) {
  return refreshPublishingAccount(workspaceId,accountId,actor,'youtube');
}

export async function refreshPublishingAccount(workspaceId:string, accountId:string, actor:string, requiredPlatform?:'youtube'|'tiktok'|'instagram') {
  const account=await withWorkspaceTransaction<any>(workspaceId,tx=>tx.publishingAccount.findFirst({where:{workspaceId,id:accountId,status:'ACTIVE'},select:{platform:true}}));
  const platform=account?.platform;
  if(!['youtube','tiktok','instagram'].includes(platform) || (requiredPlatform && requiredPlatform!==platform))throw new Error('ACCOUNT_NOT_ACTIVE');
  const def=getProviderDefinition(platform==='youtube'?'youtube_google':platform==='tiktok'?'tiktok':'instagram_meta');
  if(!def?.oauth)throw new Error('OAUTH_NOT_SUPPORTED');
  const leaseId=randomUUID();
  const row=await withWorkspaceTransaction<any>(workspaceId,async tx=>{
    const now=new Date();
    const claimed=await tx.publishingAccountCredential.updateMany({
      where:{workspaceId,accountId,account:{platform,status:'ACTIVE'},AND:[
        {OR:[{refreshLeaseUntil:null},{refreshLeaseUntil:{lte:now}}]},
        {OR:[{nextRefreshAt:null},{nextRefreshAt:{lte:now}}]}
      ]},
      data:{refreshLeaseId:leaseId,refreshLeaseUntil:new Date(now.getTime()+120000)}
    });
    if(claimed.count!==1)throw new Error('ACCOUNT_REFRESH_UNAVAILABLE');
    return tx.publishingAccountCredential.findFirst({where:{workspaceId,accountId,refreshLeaseId:leaseId},include:{account:true}});
  });
  if(!row)throw new Error('ACCOUNT_NOT_ACTIVE');
  const context='publishing-account:'+accountId;
  try {
    const resolved=await resolveCredential(workspaceId,def);
    const payload=decryptCredential(row,workspaceId,context);
    if(payload.identityVerified!==true || (platform==='youtube'?payload.channelId!==row.account.accountKey:payload.platform!==platform||payload.providerAccountId!==row.account.accountKey) || (platform==='instagram'?!payload.accessToken:!payload.refreshToken))throw new Error('ACCOUNT_IDENTITY_NOT_VERIFIED');
    const ctx=probeContext();
    const underlyingFetch=ctx.fetchImpl??fetch;
    const boundedFetch:typeof fetch=(input,init)=>underlyingFetch(input,{...init,signal:init?.signal?AbortSignal.any([init.signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)});
    const token=await refreshAccessToken(def,{refreshToken:String(platform==='instagram'?payload.accessToken:payload.refreshToken),clientId:String(resolved.payload.clientId??resolved.payload.clientKey??resolved.payload.appId??''),clientSecret:String(resolved.payload.clientSecret??resolved.payload.appSecret??'')},{...ctx,fetchImpl:boundedFetch});
    if(platform==='youtube'){
      const {verifyYouTubeAccountIdentity}=await import('../youtube-account-identity.js');
      await verifyYouTubeAccountIdentity(token.accessToken,row.account.accountKey,boundedFetch);
    }else{
      const {verifySocialIdentity}=await import('../social-account-binding.js');
      await verifySocialIdentity(platform, row.account.accountKey,token.accessToken,boundedFetch);
    }
    const encrypted=encryptCredential({...payload,accessToken:token.accessToken,refreshToken:token.refreshToken||payload.refreshToken,expiresAt:token.expiresAt,scopes:token.scopes.length?token.scopes:payload.scopes},workspaceId,context);
    await withWorkspaceTransaction(workspaceId,async tx=>{
      const changed=await tx.publishingAccountCredential.updateMany({where:{workspaceId,accountId,iv:row.iv,refreshLeaseId:leaseId,refreshLeaseUntil:{gt:new Date()},account:{status:'ACTIVE',accountKey:row.account.accountKey}},data:{...encrypted,expiresAt:token.expiresAt?new Date(token.expiresAt):null,refreshLeaseId:null,refreshLeaseUntil:null,refreshFailures:0,nextRefreshAt:null}});
      if(changed.count!==1)throw new Error('CREDENTIAL_CHANGED_DURING_REFRESH');
      await writeAuditEvent({workspaceId,userId:actor==='account-refresh-scheduler'?null:actor,actor,type:platform==='youtube'?'youtube_account_token_refreshed':'social_account_token_refreshed',data:{accountId,platform,expiresAt:token.expiresAt},tx});
    });
    return {accountId,tokenExpiresAt:token.expiresAt,identityVerified:true};
  } catch(error) {
    await withWorkspaceTransaction(workspaceId,async tx=>{
      const failures=Math.min(100,row.refreshFailures+1);
      await tx.publishingAccountCredential.updateMany({where:{workspaceId,accountId,iv:row.iv,refreshLeaseId:leaseId},data:{refreshLeaseId:null,refreshLeaseUntil:null,refreshFailures:failures,nextRefreshAt:new Date(Date.now()+accountRefreshDelayMs(failures))}});
    });
    throw error;
  }
}

/** Explicit operator request; Google revocation can invalidate related grants. */
export async function revokeYouTubeAccount(workspaceId:string,accountId:string,actor:string) {
  const row=await withWorkspaceTransaction<any>(workspaceId,tx=>tx.publishingAccountCredential.findFirst({where:{workspaceId,accountId,account:{platform:'youtube'}}}));
  if(!row)throw new Error('ACCOUNT_CREDENTIAL_NOT_FOUND');
  const payload=decryptCredential(row,workspaceId,'publishing-account:'+accountId);
  if(payload.identityVerified!==true || !payload.refreshToken)throw new Error('ACCOUNT_IDENTITY_NOT_VERIFIED');
  // Disable local use before external side effect. Never delete a replacement credential.
  await withWorkspaceTransaction(workspaceId,async tx=>{
    const removed=await tx.publishingAccountCredential.deleteMany({where:{workspaceId,accountId,iv:row.iv}});
    if(removed.count!==1)throw new Error('ACCOUNT_CREDENTIAL_CHANGED');
    await writeAuditEvent({workspaceId,userId:actor,actor,type:'youtube_account_revocation_requested',data:{accountId},tx});
  });
  let providerRevoked=false;
  try {
    const response=await (probeContext().fetchImpl??fetch)('https://oauth2.googleapis.com/revoke',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:String(payload.refreshToken)}),redirect:'error',signal:AbortSignal.timeout(10000)});
    providerRevoked=response.ok;
  } catch { /* local access stays disabled */ }
  await withWorkspaceTransaction(workspaceId,tx=>writeAuditEvent({workspaceId,userId:actor,actor,type:'youtube_account_revocation_result',data:{accountId,providerRevoked},tx}));
  return {accountId,removed:true,providerRevoked};
}

/** Local disconnect precedes provider revocation. Meta revocation is app-wide for the authorizing user. */
export async function revokePublishingAccount(workspaceId:string,accountId:string,actor:string){
  const row=await withWorkspaceTransaction<any>(workspaceId,tx=>tx.publishingAccountCredential.findFirst({where:{workspaceId,accountId},include:{account:true}}));
  if(!row)throw new Error('ACCOUNT_CREDENTIAL_NOT_FOUND');
  const platform=row.account.platform;
  if(platform==='youtube')return revokeYouTubeAccount(workspaceId,accountId,actor);
  if(platform!=='tiktok' && platform!=='instagram')throw new Error('INVALID_ACCOUNT_PROVIDER');
  const payload=decryptCredential(row,workspaceId,'publishing-account:'+accountId);
  if(payload.identityVerified!==true || payload.platform!==platform || payload.providerAccountId!==row.account.accountKey || !payload.accessToken)throw new Error('ACCOUNT_IDENTITY_NOT_VERIFIED');
  const def=getProviderDefinition(platform==='tiktok'?'tiktok':'instagram_meta');
  if(!def)throw new Error('INVALID_ACCOUNT_PROVIDER');
  const resolved=await resolveCredential(workspaceId,def);
  if(platform==='tiktok' && (!resolved.payload.clientKey || !resolved.payload.clientSecret))throw new Error('OAUTH_CLIENT_REQUIRED');
  await withWorkspaceTransaction(workspaceId,async tx=>{
    const removed=await tx.publishingAccountCredential.deleteMany({where:{workspaceId,accountId,iv:row.iv,OR:[{refreshLeaseUntil:null},{refreshLeaseUntil:{lte:new Date()}}]}});
    if(removed.count!==1)throw new Error('ACCOUNT_CREDENTIAL_CHANGED');
    await writeAuditEvent({workspaceId,userId:actor,actor,type:'social_account_revocation_requested',data:{accountId,platform},tx});
  });
  let providerRevoked=false;
  try{
    const fetchImpl=probeContext().fetchImpl??fetch;
    const common={redirect:'error' as const,signal:AbortSignal.timeout(10000)};
    const response=platform==='tiktok'
      ? await fetchImpl('https://open.tiktokapis.com/v2/oauth/revoke/',{...common,method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_key:String(resolved.payload.clientKey),client_secret:String(resolved.payload.clientSecret),token:String(payload.accessToken)})})
      : await fetchImpl('https://graph.facebook.com/v21.0/me/permissions',{...common,method:'DELETE',headers:{Authorization:'Bearer '+String(payload.accessToken)}});
    if(response.ok){
      const result=await response.json() as any;
      providerRevoked=platform==='tiktok'?result?.error?.code==='ok'||result?.error==='ok'||(result && Object.keys(result).length===0):result?.success===true;
    }
  }catch{ /* no false provider success */ }
  await withWorkspaceTransaction(workspaceId,tx=>writeAuditEvent({workspaceId,userId:actor,actor,type:'social_account_revocation_result',data:{accountId,platform,providerRevoked},tx}));
  return {accountId,removed:true,providerRevoked};
}
