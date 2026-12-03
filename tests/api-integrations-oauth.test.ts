import 'dotenv/config';
import { createHash, createHmac } from 'node:crypto';
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { setProbeContextOverride } from '../src/api-integration-center/service.js';

async function signup(app: any, label: string) {
  const slug = `${label}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const email = `${slug}@x.com`;
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/signup',
    payload: { email, password: 'password1234', workspaceName: label.toUpperCase(), workspaceSlug: slug },
  });
  const workspaceId = res.json().workspace.id as string;
  const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: 'password1234' } });
  return { workspaceId, email, cookie: login.headers['set-cookie'], headers: { cookie: login.headers['set-cookie'], 'x-workspace-id': workspaceId } };
}

describe('phase F oauth lifecycle security', () => {
  let app: any;
  const workspaces: string[] = [];
  const originalBaseUrl = process.env.API_INTEGRATIONS_OAUTH_BASE_URL;
  const originalTikTokMode = process.env.TIKTOK_OAUTH_MODE;
  let tokenCalls: Array<{ url: string; init: any }> = [];

  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => {
    setProbeContextOverride(null);
    if (originalBaseUrl === undefined) delete process.env.API_INTEGRATIONS_OAUTH_BASE_URL;
    else process.env.API_INTEGRATIONS_OAUTH_BASE_URL = originalBaseUrl;
    if (originalTikTokMode === undefined) delete process.env.TIKTOK_OAUTH_MODE;
    else process.env.TIKTOK_OAUTH_MODE = originalTikTokMode;
    for (const id of workspaces) await prisma.workspace.deleteMany({ where: { id } });
    await app.close();
    await prisma.$disconnect();
  });
  beforeEach(() => {
    tokenCalls = [];
    delete process.env.API_INTEGRATIONS_OAUTH_BASE_URL;
    delete process.env.TIKTOK_OAUTH_MODE;
    setProbeContextOverride({
      fetchImpl: (async (input: any, init: any) => {
        const url = String(input);
        if (url.includes('/token')) tokenCalls.push({ url, init });
        return new Response(JSON.stringify({ access_token: 'oauth-secret-value', refresh_token: 'oauth-refresh-value', expires_in: 3600, scope: 'youtube.readonly' }), { status: 200, headers: { 'content-type': 'application/json' } });
      }) as typeof fetch,
      sleep: async () => undefined,
    } as any);
  });
  afterEach(() => {
    setProbeContextOverride(null);
    delete process.env.API_INTEGRATIONS_OAUTH_BASE_URL;
  });

  async function saveCredentials(ws: any, provider: string, payload: Record<string, string>) {
    const saved = await app.inject({
      method: 'POST',
      url: `/api/api-integrations/${provider}/credentials`,
      headers: ws.headers,
      payload,
    });
    expect(saved.statusCode).toBe(200);
  }

  async function prepare(ws: any) {
    await saveCredentials(ws, 'youtube_google', { clientId: 'client-regression-id', clientSecret: 'client-regression-secret' });
  }

  function cookiePair(setCookie: any): string {
    const raw = Array.isArray(setCookie) ? setCookie[0] : String(setCookie);
    return raw.split(';')[0];
  }

  /** The OAuth cookie is signed, not encrypted, so its payload is readable in a test. */
  function oauthPayload(setCookie: any): { state: string; verifier?: string | null; workspaceId: string } {
    const raw = Array.isArray(setCookie) ? setCookie[0] : String(setCookie);
    const pair = raw.split(';')[0];
    const value = pair.slice(pair.indexOf('=') + 1);
    return JSON.parse(Buffer.from(value.split('.')[0], 'base64url').toString('utf8'));
  }

  /**
   * Re-sign an OAuth cookie with a chosen verifier. This mirrors
   * `oauthCookieKey()`/`signOAuthCookie()` on purpose so the PKCE branch is
   * reached through the real HTTP route instead of bypassing it.
   */
  function forgeOAuthCookie(payload: { state: string; verifier?: string | null; workspaceId: string }): string {
    const dedicated = String(process.env.OAUTH_COOKIE_SECRET ?? '').trim();
    const secret = dedicated.length >= 32
      ? Buffer.from(dedicated, 'utf8')
      : createHmac('sha256', String(process.env.SESSION_JWT_SECRET ?? '')).update('ugc-oauth-cookie/v1').digest();
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = createHmac('sha256', secret).update(body).digest('base64url');
    return `ugc_api_oauth=${body}.${signature}`;
  }

  it('binds OAuth to the original account without replacing workspace credentials', async () => {
    const ws = await signup(app, 'oauth-account');
    workspaces.push(ws.workspaceId);
    await prepare(ws);
    const channelId = 'UC' + 'a'.repeat(22);
    const accounts = await withWorkspaceTransaction<any>(ws.workspaceId, async tx => {
      const first = await tx.publishingAccount.create({data:{workspaceId:ws.workspaceId,platform:'youtube',accountKey:channelId}});
      const second = await tx.publishingAccount.create({data:{workspaceId:ws.workspaceId,platform:'youtube',accountKey:'UC'+'b'.repeat(22)}});
      return {first,second};
    });
    setProbeContextOverride({fetchImpl: (async (input:any) => new Response(JSON.stringify(String(input).includes('/channels') ? {items:[{id:channelId}]} : {access_token:'account-secret',refresh_token:'account-refresh',expires_in:3600,scope:'youtube.readonly'}),{status:200,headers:{'content-type':'application/json'}})) as typeof fetch,sleep:async()=>undefined} as any);
    const started = await app.inject({method:'GET',url:'/api/api-integrations/oauth/youtube_google/start?accountId='+accounts.first.id,headers:ws.headers});
    expect(started.statusCode).toBe(200);
    const callback = await app.inject({method:'GET',url:'/api/api-integrations/oauth/youtube_google/callback?state='+started.json().state+'&code=valid&accountId='+accounts.second.id,headers:{cookie:cookiePair(ws.cookie)+'; '+cookiePair(started.headers['set-cookie'])}});
    expect(callback.statusCode).toBe(200);
    expect(callback.json().account.accountId).toBe(accounts.first.id);
    expect(callback.body).not.toContain('account-secret');
    const rows = await withWorkspaceTransaction<any>(ws.workspaceId,async tx=>({accounts:await tx.publishingAccountCredential.findMany({where:{workspaceId:ws.workspaceId}}),provider:await tx.apiCredential.findUnique({where:{workspaceId_providerKey:{workspaceId:ws.workspaceId,providerKey:'youtube_google'}}})}));
    expect(rows.accounts).toHaveLength(1);
    expect(rows.accounts[0].accountId).toBe(accounts.first.id);
    expect(rows.provider.expiresAt).toBeNull();
  });

  it('starts OAuth with state, an absolute registered redirect and an HttpOnly cookie', async () => {
    const ws = await signup(app, 'oauth-start');
    workspaces.push(ws.workspaceId);
    await prepare(ws);
    const res = await app.inject({
      method: 'GET',
      url: '/api/api-integrations/oauth/youtube_google/start?redirectUri=https%3A%2F%2Fevil.example%2Fcatch',
      headers: ws.headers,
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    const url = new URL(body.authorizationUrl);
    expect(url.searchParams.get('state')).toBe(body.state);
    expect(url.searchParams.get('client_id')).toBe('client-regression-id');
    expect(url.searchParams.get('access_type')).toBe('offline');
    // Documented Google web-server flow uses state + confidential client, not PKCE.
    expect(url.searchParams.get('code_challenge')).toBeNull();
    expect(body.redirectUri).toMatch(/^http:\/\/localhost(?::\d+)?\/api\/api-integrations\/oauth\/youtube_google\/callback$/);
    expect(url.searchParams.get('redirect_uri')).toBe(body.redirectUri);
    expect(url.searchParams.get('redirect_uri')).not.toContain('evil.example');
    const setCookie = String(res.headers['set-cookie']);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(JSON.stringify(body)).not.toContain('client-regression-secret');
  });

  it('uses a configured absolute base URL and rejects untrusted request origins', async () => {
    const ws = await signup(app, 'oauth-origin');
    workspaces.push(ws.workspaceId);
    await prepare(ws);

    process.env.API_INTEGRATIONS_OAUTH_BASE_URL = 'https://ugc.example.com';
    const configured = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/youtube_google/start', headers: ws.headers });
    expect(configured.statusCode).toBe(200);
    expect(configured.json().redirectUri).toBe('https://ugc.example.com/api/api-integrations/oauth/youtube_google/callback');

    delete process.env.API_INTEGRATIONS_OAUTH_BASE_URL;
    const injected = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/youtube_google/start', headers: { ...ws.headers, host: 'evil.example' } });
    expect(injected.statusCode).toBe(503);
    expect(injected.json().error).toBe('INVALID_OAUTH_REDIRECT_BASE_URL');
  });

  it('rejects wrong state, missing cookie and cross-provider callbacks without consuming state', async () => {
    const ws = await signup(app, 'oauth-state');
    workspaces.push(ws.workspaceId);
    await prepare(ws);
    const started = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/youtube_google/start', headers: ws.headers });
    const { state } = started.json();
    const oauthCookie = cookiePair(started.headers['set-cookie']);

    const wrongState = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/youtube_google/callback?workspaceId=${ws.workspaceId}&state=not-the-state&code=auth-code`,
      headers: { cookie: `${cookiePair(ws.cookie)}; ${oauthCookie}`, 'x-workspace-id': ws.workspaceId },
    });
    expect(wrongState.statusCode).toBe(403);
    expect(wrongState.json().error).toBe('INVALID_OAUTH_STATE');

    const noCookie = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/youtube_google/callback?state=${state}&code=auth-code`,
      headers: { cookie: ws.cookie, 'x-workspace-id': ws.workspaceId },
    });
    expect(noCookie.statusCode).toBe(403);
    expect(noCookie.json().error).toBe('OAUTH_COOKIE_MISMATCH');

    const tamperedCookie = oauthCookie.replace(/.$/, (last) => (last === 'A' ? 'B' : 'A'));
    const tampered = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/youtube_google/callback?state=${state}&code=auth-code`,
      headers: { cookie: `${cookiePair(ws.cookie)}; ${tamperedCookie}`, 'x-workspace-id': ws.workspaceId },
    });
    expect(tampered.statusCode).toBe(403);
    expect(tampered.json().error).toBe('OAUTH_COOKIE_MISMATCH');
    expect(tokenCalls).toHaveLength(0);

    const wrongProvider = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/tiktok/callback?state=${state}&code=auth-code`,
      headers: { cookie: `${cookiePair(ws.cookie)}; ${oauthCookie}`, 'x-workspace-id': ws.workspaceId },
    });
    expect(wrongProvider.statusCode).toBe(403);
    expect(wrongProvider.json().error).toBe('INVALID_OAUTH_STATE');
    expect(JSON.stringify(wrongProvider.body)).not.toContain('oauth-secret-value');

    const rows = await withWorkspaceTransaction(ws.workspaceId, (tx: any) => tx.oAuthAuthorization.findMany({ where: { workspaceId: ws.workspaceId, providerKey: 'youtube_google' } })) as any[];
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((row) => row.consumedAt === null)).toBe(true);
  });

  it('completes a real-provider-style callback without a workspace query and refreshes tokens securely', async () => {
    const ws = await signup(app, 'oauth-valid');
    workspaces.push(ws.workspaceId);
    await prepare(ws);
    const started = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/youtube_google/start', headers: ws.headers });
    const { state, redirectUri } = started.json();
    expect(redirectUri).toContain('/api/api-integrations/oauth/youtube_google/callback');
    const callback = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/youtube_google/callback?state=${state}&code=valid-auth-code`,
      headers: { cookie: `${cookiePair(ws.cookie)}; ${cookiePair(started.headers['set-cookie'])}` },
    });
    expect(callback.statusCode).toBe(200);
    expect(callback.json().status).toBe('CONFIGURED');
    expect(JSON.stringify(callback.body)).not.toContain('oauth-secret-value');
    expect(JSON.stringify(callback.body)).not.toContain('oauth-refresh-value');
    expect(tokenCalls).toHaveLength(1);
    expect(String(tokenCalls[0].init.body)).toContain(`redirect_uri=${encodeURIComponent(redirectUri)}`);

    const detail = await app.inject({ method: 'GET', url: '/api/api-integrations/youtube_google', headers: ws.headers });
    expect(detail.json().connection.tokenExpiresAt).toBeTruthy();
    expect(JSON.stringify(detail.body)).not.toContain('oauth-secret-value');

    const consumed = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/youtube_google/callback?state=${state}&code=valid-auth-code`,
      headers: { cookie: `${cookiePair(ws.cookie)}; ${cookiePair(started.headers['set-cookie'])}` },
    });
    expect(consumed.statusCode).toBe(403);
    expect(consumed.json().error).toBe('INVALID_OAUTH_STATE');

    const refresh = await app.inject({ method: 'POST', url: '/api/api-integrations/youtube_google/refresh', headers: ws.headers, payload: {} });
    expect(refresh.statusCode).toBe(200);
    expect(refresh.json().status).toBe('CONFIGURED');
    expect(JSON.stringify(refresh.body)).not.toContain('oauth-secret-value');
  });

  it('allows only one concurrent callback to exchange an authorization code', async () => {
    const ws = await signup(app, 'oauth-concurrent');
    workspaces.push(ws.workspaceId);
    await prepare(ws);
    const started = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/youtube_google/start', headers: ws.headers });
    const request = {
      method: 'GET',
      url: '/api/api-integrations/oauth/youtube_google/callback?state=' + started.json().state + '&code=concurrent-code',
      headers: { cookie: cookiePair(ws.cookie) + '; ' + cookiePair(started.headers['set-cookie']) },
    };
    const results = await Promise.all([app.inject(request), app.inject(request)]);
    expect(results.map(r => r.statusCode).sort()).toEqual([200, 403]);
    expect(tokenCalls).toHaveLength(1);
  });

  it('uses the documented TikTok web parameters and tokens never appear in responses', async () => {
    const ws = await signup(app, 'oauth-tiktok-web');
    workspaces.push(ws.workspaceId);
    await saveCredentials(ws, 'tiktok', { clientKey: 'client-key-regression', clientSecret: 'client-secret-regression' });
    const started = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/tiktok/start', headers: ws.headers });
    expect(started.statusCode).toBe(200);
    const { state, redirectUri, authorizationUrl } = started.json();
    const authorize = new URL(authorizationUrl);
    expect(authorize.origin + authorize.pathname).toBe('https://www.tiktok.com/v2/auth/authorize/');
    expect(authorize.searchParams.get('client_key')).toBe('client-key-regression');
    expect(authorize.searchParams.get('client_id')).toBeNull();
    expect(authorize.searchParams.get('scope')).toBe('user.info.basic,video.publish');
    expect(authorize.searchParams.get('code_challenge')).toBeNull();
    expect(authorize.searchParams.get('redirect_uri')).toBe(redirectUri);

    const callback = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/tiktok/callback?state=${state}&code=tiktok-code`,
      headers: { cookie: `${cookiePair(ws.cookie)}; ${cookiePair(started.headers['set-cookie'])}` },
    });
    expect(callback.statusCode).toBe(200);
    expect(tokenCalls).toHaveLength(1);
    const tokenBody = String(tokenCalls[0].init.body);
    expect(tokenBody).toContain('client_key=client-key-regression');
    expect(tokenBody).toContain('client_secret=client-secret-regression');
    expect(tokenBody).not.toContain('client_id=');
    expect(JSON.stringify(callback.body)).not.toContain('oauth-secret-value');
    expect(JSON.stringify(callback.body)).not.toContain('client-secret-regression');
  });

  it('rejects OAuth start/callback for foreign workspace and missing credentials', async () => {
    const owner = await signup(app, 'oauth-foreign-owner');
    const other = await signup(app, 'oauth-foreign-other');
    workspaces.push(owner.workspaceId, other.workspaceId);
    const start = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/youtube_google/start', headers: { cookie: other.cookie, 'x-workspace-id': owner.workspaceId } });
    expect(start.statusCode).toBe(403);
    const callback = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/youtube_google/callback?workspaceId=${owner.workspaceId}&state=x&code=y`,
      headers: { cookie: other.cookie },
    });
    expect(callback.statusCode).toBe(403);

    const noClient = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/tiktok/start', headers: owner.headers });
    expect(noClient.statusCode).toBe(502);
    expect(noClient.json().error).toBe('OAUTH_CLIENT_ID_REQUIRED');
    const unsupported = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/yaps/start', headers: owner.headers });
    expect(unsupported.statusCode).toBe(400);
  });

  // --- TikTok Desktop Login Kit (opt-in via TIKTOK_OAUTH_MODE=desktop) ---

  async function desktopStart(ws: any) {
    process.env.TIKTOK_OAUTH_MODE = 'desktop';
    return app.inject({ method: 'GET', url: '/api/api-integrations/oauth/tiktok/start', headers: { ...ws.headers, host: '127.0.0.1:3000' } });
  }

  it('desktop mode derives a loopback redirect and hex-encoded S256 PKCE', async () => {
    const ws = await signup(app, 'oauth-tiktok-desktop');
    workspaces.push(ws.workspaceId);
    await saveCredentials(ws, 'tiktok', { clientKey: 'client-key-desktop', clientSecret: 'client-secret-desktop' });

    const started = await desktopStart(ws);
    expect(started.statusCode).toBe(200);
    const { state, redirectUri, authorizationUrl } = started.json();

    // TikTok Desktop Login Kit: absolute, static loopback URI with an explicit port.
    expect(redirectUri).toBe('http://127.0.0.1:3000/api/api-integrations/oauth/tiktok/callback');

    const authorize = new URL(authorizationUrl);
    expect(authorize.origin + authorize.pathname).toBe('https://www.tiktok.com/v2/auth/authorize/');
    expect(authorize.searchParams.get('client_key')).toBe('client-key-desktop');
    expect(authorize.searchParams.get('client_id')).toBeNull();
    expect(authorize.searchParams.get('response_type')).toBe('code');
    expect(authorize.searchParams.get('scope')).toBe('user.info.basic,video.publish');
    expect(authorize.searchParams.get('redirect_uri')).toBe(redirectUri);
    expect(authorize.searchParams.get('state')).toBe(state);
    expect(authorize.searchParams.get('code_challenge_method')).toBe('S256');

    // TikTok requires hex-encoded SHA256, not RFC 7636 base64url.
    const challenge = String(authorize.searchParams.get('code_challenge'));
    expect(challenge).toMatch(/^[0-9a-f]{64}$/);
    const { verifier } = oauthPayload(started.headers['set-cookie']);
    expect(typeof verifier).toBe('string');
    expect(verifier!.length).toBeGreaterThanOrEqual(43);
    expect(verifier!.length).toBeLessThanOrEqual(128);
    expect(verifier).toMatch(/^[A-Za-z0-9._~-]+$/);
    expect(challenge).toBe(createHash('sha256').update(verifier!).digest('hex'));

    // The state cookie must survive the top-level return from tiktok.com.
    const setCookie = String(started.headers['set-cookie']);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(JSON.stringify(started.body)).not.toContain('client-secret-desktop');
  });

  it('desktop callback exchanges the code with the stored verifier', async () => {
    const ws = await signup(app, 'oauth-tiktok-desktop-cb');
    workspaces.push(ws.workspaceId);
    await saveCredentials(ws, 'tiktok', { clientKey: 'client-key-d2', clientSecret: 'client-secret-d2' });

    const started = await desktopStart(ws);
    expect(started.statusCode).toBe(200);
    const { state, redirectUri } = started.json();
    const verifier = oauthPayload(started.headers['set-cookie']).verifier!;

    const callback = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/tiktok/callback?state=${state}&code=tiktok-desktop-code`,
      headers: { cookie: `${cookiePair(ws.cookie)}; ${cookiePair(started.headers['set-cookie'])}`, host: '127.0.0.1:3000' },
    });
    expect(callback.statusCode).toBe(200);
    expect(callback.json().status).toBe('CONFIGURED');
    expect(tokenCalls).toHaveLength(1);

    const tokenParams = new URLSearchParams(String(tokenCalls[0].init.body));
    expect(tokenParams.get('code_verifier')).toBe(verifier);
    expect(tokenParams.get('redirect_uri')).toBe(redirectUri);
    expect(tokenParams.get('client_key')).toBe('client-key-d2');
    expect(JSON.stringify(callback.body)).not.toContain('client-secret-d2');
    expect(JSON.stringify(callback.body)).not.toContain('oauth-secret-value');
  });

  it('desktop callback rejects a wrong verifier without consuming the state', async () => {
    const ws = await signup(app, 'oauth-tiktok-bad-verifier');
    workspaces.push(ws.workspaceId);
    await saveCredentials(ws, 'tiktok', { clientKey: 'client-key-d3', clientSecret: 'client-secret-d3' });

    const started = await desktopStart(ws);
    expect(started.statusCode).toBe(200);
    const { state } = started.json();
    const realCookie = cookiePair(started.headers['set-cookie']);

    const wrong = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/tiktok/callback?state=${state}&code=tiktok-code`,
      headers: { cookie: `${cookiePair(ws.cookie)}; ${forgeOAuthCookie({ state, verifier: 'z'.repeat(43), workspaceId: ws.workspaceId })}`, host: '127.0.0.1:3000' },
    });
    expect(wrong.statusCode).toBe(403);
    expect(wrong.json().error).toBe('PKCE_VERIFICATION_FAILED');
    expect(tokenCalls).toHaveLength(0);

    // The failed attempt must not burn the one-time state.
    const retry = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/tiktok/callback?state=${state}&code=tiktok-code`,
      headers: { cookie: `${cookiePair(ws.cookie)}; ${realCookie}`, host: '127.0.0.1:3000' },
    });
    expect(retry.statusCode).toBe(200);
    expect(tokenCalls).toHaveLength(1);
  });

  it('desktop callback rejects a missing verifier', async () => {
    const ws = await signup(app, 'oauth-tiktok-no-verifier');
    workspaces.push(ws.workspaceId);
    await saveCredentials(ws, 'tiktok', { clientKey: 'client-key-d4', clientSecret: 'client-secret-d4' });

    const started = await desktopStart(ws);
    expect(started.statusCode).toBe(200);
    const { state } = started.json();

    const missing = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/tiktok/callback?state=${state}&code=tiktok-code`,
      headers: { cookie: `${cookiePair(ws.cookie)}; ${forgeOAuthCookie({ state, verifier: null, workspaceId: ws.workspaceId })}`, host: '127.0.0.1:3000' },
    });
    expect(missing.statusCode).toBe(403);
    expect(missing.json().error).toBe('PKCE_VERIFICATION_FAILED');
    expect(tokenCalls).toHaveLength(0);
  });

  it('desktop mode keeps session, state and cookie checks and fails closed on a non-loopback base', async () => {
    const ws = await signup(app, 'oauth-tiktok-desktop-guards');
    workspaces.push(ws.workspaceId);
    await saveCredentials(ws, 'tiktok', { clientKey: 'client-key-d5', clientSecret: 'client-secret-d5' });

    // No session on start.
    process.env.TIKTOK_OAUTH_MODE = 'desktop';
    const anonymous = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/tiktok/start' });
    expect(anonymous.statusCode).toBe(401);

    const started = await desktopStart(ws);
    expect(started.statusCode).toBe(200);
    const { state } = started.json();
    const oauthCookie = cookiePair(started.headers['set-cookie']);

    // Missing state cookie.
    const noCookie = await app.inject({
      method: 'GET',
      url: `/api/api-integrations/oauth/tiktok/callback?state=${state}&code=tiktok-code`,
      headers: { cookie: cookiePair(ws.cookie), host: '127.0.0.1:3000' },
    });
    expect(noCookie.statusCode).toBe(403);
    expect(noCookie.json().error).toBe('OAUTH_COOKIE_MISMATCH');

    // Wrong state.
    const wrongState = await app.inject({
      method: 'GET',
      url: '/api/api-integrations/oauth/tiktok/callback?state=not-the-state&code=tiktok-code',
      headers: { cookie: `${cookiePair(ws.cookie)}; ${oauthCookie}`, host: '127.0.0.1:3000' },
    });
    expect(wrongState.statusCode).toBe(403);
    expect(wrongState.json().error).toBe('INVALID_OAUTH_STATE');
    expect(tokenCalls).toHaveLength(0);

    // A configured non-loopback base must never be sent to TikTok.
    process.env.API_INTEGRATIONS_OAUTH_BASE_URL = 'https://ugc.example.com';
    const nonLoopback = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/tiktok/start', headers: { ...ws.headers, host: '127.0.0.1:3000' } });
    expect(nonLoopback.statusCode).toBe(503);
    expect(nonLoopback.json().error).toBe('TIKTOK_DESKTOP_LOOPBACK_REQUIRED');
    delete process.env.API_INTEGRATIONS_OAUTH_BASE_URL;

    // An unknown mode value fails closed instead of silently using the web flow.
    process.env.TIKTOK_OAUTH_MODE = 'desktop-typo';
    const badMode = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/tiktok/start', headers: { ...ws.headers, host: '127.0.0.1:3000' } });
    expect(badMode.statusCode).toBe(503);
    expect(badMode.json().error).toBe('INVALID_TIKTOK_OAUTH_MODE');
  });

  it('keeps the TikTok web flow unchanged when desktop mode is not configured', async () => {
    const ws = await signup(app, 'oauth-tiktok-web-default');
    workspaces.push(ws.workspaceId);
    await saveCredentials(ws, 'tiktok', { clientKey: 'client-key-web', clientSecret: 'client-secret-web' });

    const started = await app.inject({ method: 'GET', url: '/api/api-integrations/oauth/tiktok/start', headers: ws.headers });
    expect(started.statusCode).toBe(200);
    const { redirectUri, authorizationUrl } = started.json();
    expect(redirectUri).toMatch(/^http:\/\/localhost(?::\d+)?\/api\/api-integrations\/oauth\/tiktok\/callback$/);
    const authorize = new URL(authorizationUrl);
    expect(authorize.searchParams.get('code_challenge')).toBeNull();
    expect(authorize.searchParams.get('code_challenge_method')).toBeNull();
    expect(oauthPayload(started.headers['set-cookie']).verifier).toBeNull();
  });

  // --- YouTube regression on the registered origin (localhost is a different origin) ---

  it('both YouTube flows use the registered http://127.0.0.1:3000 origin without PKCE', async () => {
    const ws = await signup(app, 'oauth-yt-registered-origin');
    workspaces.push(ws.workspaceId);
    await saveCredentials(ws, 'youtube_google', { clientId: 'yt-google-id', clientSecret: 'yt-google-secret' });
    await saveCredentials(ws, 'youtube_analytics', { clientId: 'yt-analytics-id', clientSecret: 'yt-analytics-secret' });

    for (const provider of ['youtube_google', 'youtube_analytics']) {
      const started = await app.inject({
        method: 'GET',
        url: `/api/api-integrations/oauth/${provider}/start`,
        headers: { ...ws.headers, host: '127.0.0.1:3000' },
      });
      expect(started.statusCode).toBe(200);
      const { state, redirectUri, authorizationUrl } = started.json();
      expect(redirectUri).toBe(`http://127.0.0.1:3000/api/api-integrations/oauth/${provider}/callback`);

      const authorize = new URL(authorizationUrl);
      expect(authorize.searchParams.get('redirect_uri')).toBe(redirectUri);
      expect(authorize.searchParams.get('code_challenge')).toBeNull();
      expect(authorize.searchParams.get('code_challenge_method')).toBeNull();
      expect(authorize.searchParams.get('state')).toBe(state);
      expect(oauthPayload(started.headers['set-cookie']).verifier).toBeNull();

      const callback = await app.inject({
        method: 'GET',
        url: `/api/api-integrations/oauth/${provider}/callback?state=${state}&code=yt-code-${provider}`,
        headers: { cookie: `${cookiePair(ws.cookie)}; ${cookiePair(started.headers['set-cookie'])}`, host: '127.0.0.1:3000' },
      });
      expect(callback.statusCode).toBe(200);
      expect(callback.json().status).toBe('CONFIGURED');
      expect(String(tokenCalls[0].init.body)).toContain(`redirect_uri=${encodeURIComponent(redirectUri)}`);
      expect(JSON.stringify(callback.body)).not.toContain('yt-google-secret');
      expect(JSON.stringify(callback.body)).not.toContain('yt-analytics-secret');
      expect(tokenCalls.pop()).toBeDefined();
    }
    expect(tokenCalls).toHaveLength(0);
  });
});
