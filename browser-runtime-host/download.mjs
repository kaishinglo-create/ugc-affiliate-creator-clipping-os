/**
 * Shared download helper for both browser runtime hosts.
 *
 * The Playwright host (server.mjs) and the CDP host (cdp-server.mjs) previously
 * answered /download with `{size: 0}` without transferring any bytes. This
 * module performs the real fetch and returns the actual bytes so the gateway
 * can persist them inside the requesting workspace.
 *
 * The fetch implementation is injectable, which keeps the whole module
 * testable offline. No URL, header, body or error string is logged here.
 */

const DEFAULT_MAX_BYTES = 20 * 1024 * 1024;
const DEFAULT_TIMEOUT_MS = 30000;
const FILE_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

/** Bounded download cap shared by both runtime hosts (default 20 MiB). */
export function downloadMaxBytes() {
  const configured = Number(process.env.BROWSER_RUNTIME_MAX_DOWNLOAD_BYTES ?? 0);
  if (Number.isFinite(configured) && configured > 0) return Math.min(Math.trunc(configured), 64 * 1024 * 1024);
  return DEFAULT_MAX_BYTES;
}

/** Basename-only, workspace-safe file name derived from any untrusted input. */
export function sanitizeDownloadFileName(raw, fallback = 'download') {
  const base = String(raw ?? '').split(/[\\/]/).pop() ?? '';
  const cleaned = base
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\.\.+/g, '.')
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .replace(/^[^A-Za-z0-9]+/, '')
    .slice(0, 128);
  return FILE_NAME_RE.test(cleaned) && !cleaned.includes('..') ? cleaned : fallback;
}

/** Extract a safe file name from a URL path, decoding percent-escapes when possible. */
export function fileNameFromUrl(raw) {
  try {
    const segment = new URL(String(raw)).pathname.split('/').pop() || '';
    let decoded = segment;
    try { decoded = decodeURIComponent(segment); } catch { /* keep raw segment */ }
    return sanitizeDownloadFileName(decoded);
  } catch {
    return 'download';
  }
}

function declaredLength(headers) {
  if (!headers) return null;
  const raw = typeof headers.get === 'function'
    ? headers.get('content-length')
    : (headers['content-length'] ?? headers['Content-Length']);
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : null;
}

function finalUrlOf(response, fallback, kind) {
  try {
    const value = kind === 'function' ? response.url() : response.url;
    return typeof value === 'string' && value ? value : fallback;
  } catch {
    return fallback;
  }
}

function errorCode(error, fallback) {
  const message = error instanceof Error ? error.message : String(error);
  return /^DOWNLOAD_[A-Z_0-9]+$/.test(message) || /^URL_[A-Z_0-9]+$/.test(message) ? message : fallback;
}

function assertBytes(bytes, maxBytes) {
  if (!Buffer.isBuffer(bytes) || bytes.length === 0) throw new Error('DOWNLOAD_EMPTY');
  if (bytes.length > maxBytes) throw new Error('DOWNLOAD_TOO_LARGE');
}

async function readFetchBody(response, maxBytes) {
  const body = response.body;
  if (body && typeof body.getReader === 'function') {
    const reader = body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error('DOWNLOAD_TOO_LARGE');
      }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length > maxBytes) throw new Error('DOWNLOAD_TOO_LARGE');
  return buffer;
}

/**
 * Download with an injectable fetch implementation (Node fetch by default).
 * `assertUrl` can re-validate the final URL after redirects.
 */
export async function downloadWithFetch(url, options = {}) {
  const {
    fetchImpl = globalThis.fetch,
    maxBytes = downloadMaxBytes(),
    timeoutMs = DEFAULT_TIMEOUT_MS,
    assertUrl,
  } = options;
  if (typeof fetchImpl !== 'function') throw new Error('DOWNLOAD_FAILED');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    let response;
    try {
      response = await fetchImpl(url, { signal: controller.signal, redirect: 'follow' });
    } catch (error) {
      throw new Error(errorCode(error, 'DOWNLOAD_FAILED'));
    }
    if (!response || typeof response.ok !== 'boolean') throw new Error('DOWNLOAD_FAILED');
    const finalUrl = finalUrlOf(response, url, typeof response.url === 'function' ? 'function' : 'property');
    if (typeof assertUrl === 'function') assertUrl(finalUrl);
    if (!response.ok) throw new Error(`DOWNLOAD_HTTP_${Number(response.status) || 0}`);
    const declared = declaredLength(response.headers);
    if (declared !== null && declared > maxBytes) throw new Error('DOWNLOAD_TOO_LARGE');
    let bytes;
    try {
      bytes = await readFetchBody(response, maxBytes);
    } catch (error) {
      throw new Error(errorCode(error, 'DOWNLOAD_FAILED'));
    }
    assertBytes(bytes, maxBytes);
    return { fileName: fileNameFromUrl(finalUrl), size: bytes.length, bytes };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Download from a Playwright APIRequestContext response. Kept separate from
 * downloadWithFetch because APIResponse exposes `ok()`, `status()`, `url()`,
 * `headers()` and `body()` instead of a web Response.
 */
export async function downloadWithResponse(response, url, options = {}) {
  const { maxBytes = downloadMaxBytes(), assertUrl } = options;
  if (!response || typeof response.ok !== 'function') throw new Error('DOWNLOAD_FAILED');
  const finalUrl = finalUrlOf(response, url, 'function');
  if (typeof assertUrl === 'function') assertUrl(finalUrl);
  if (!response.ok()) {
    const status = Number(response.status);
    throw new Error(`DOWNLOAD_HTTP_${Number.isFinite(status) && status > 0 ? status : 0}`);
  }
  const headers = typeof response.headers === 'function' ? response.headers() : response.headers;
  const declared = declaredLength(headers);
  if (declared !== null && declared > maxBytes) throw new Error('DOWNLOAD_TOO_LARGE');
  let bytes;
  try {
    const body = await response.body();
    bytes = Buffer.isBuffer(body) ? body : Buffer.from(body ?? []);
  } catch (error) {
    throw new Error(errorCode(error, 'DOWNLOAD_FAILED'));
  }
  assertBytes(bytes, maxBytes);
  return { fileName: fileNameFromUrl(finalUrl), size: bytes.length, bytes };
}
