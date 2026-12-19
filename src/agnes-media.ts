import { createHash } from 'node:crypto';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { workspaceMediaRoot } from './media-workspace.js';

const MAX_BYTES = 128 * 1024 * 1024;

function isPrivateIp(ip: string): boolean {
  if (ip === '::1' || ip === '127.0.0.1' || ip.startsWith('127.')) return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  if (ip.startsWith('169.254.') || ip === '0.0.0.0') return true;
  const l = ip.toLowerCase();
  if (l.startsWith('fc') || l.startsWith('fd') || l.startsWith('fe80:')) return true;
  return false;
}

async function assertSafeAgnesUrl(raw: string, allowedBaseUrl: string): Promise<URL> {
  const u = new URL(raw);
  const allowed = new URL(allowedBaseUrl);
  if (!['http:', 'https:'].includes(u.protocol)) throw Object.assign(new Error('INVALID_URL'), { code: 'INVALID_URL' });
  // Only allow downloads from the explicitly configured Agnes origin.
  if (u.origin !== allowed.origin) throw Object.assign(new Error('AGNES_ORIGIN_NOT_ALLOWED'), { code: 'AGNES_ORIGIN_NOT_ALLOWED' });
  const host = u.hostname.toLowerCase();
  if (isIP(host)) {
    // allow loopback/private only because it's the configured Agnes origin itself
    return u;
  }
  // For non-IP hosts, still resolve and block obviously bad targets except configured host
  if (host === 'localhost' || host.endsWith('.local')) return u;
  const resolved = await lookup(host, { all: true, verbatim: true }).catch(() => []);
  if (!resolved.length) throw Object.assign(new Error('UNSAFE_HOST'), { code: 'UNSAFE_HOST' });
  for (const r of resolved) {
    if (isPrivateIp(r.address) && !isPrivateIp(allowed.hostname) && allowed.hostname !== host) {
      throw Object.assign(new Error('UNSAFE_HOST'), { code: 'UNSAFE_HOST' });
    }
  }
  return u;
}

export async function downloadAgnesResultToWorkspace(input: {
  workspaceId: string;
  url: string;
  allowedBaseUrl: string;
  taskId?: string;
  fetchImpl?: typeof fetch;
}): Promise<{ path: string; name: string; bytes: number; contentType: string | null; sha256: string; reused: boolean }> {
  const url = await assertSafeAgnesUrl(String(input.url || '').trim(), input.allowedBaseUrl);
  const fetchImpl = input.fetchImpl ?? fetch;
  const res = await fetchImpl(url, { redirect: 'error' });
  if (!res.ok) throw Object.assign(new Error(`DOWNLOAD_FAILED_${res.status}`), { code: 'DOWNLOAD_FAILED', status: res.status });
  const contentType = res.headers.get('content-type');
  const ab = await res.arrayBuffer();
  const buf = Buffer.from(ab);
  if (buf.byteLength <= 0 || buf.byteLength > MAX_BYTES) throw Object.assign(new Error('INVALID_MEDIA_SIZE'), { code: 'INVALID_MEDIA_SIZE' });
  const sha256 = createHash('sha256').update(buf).digest('hex');
  const ext = extname(url.pathname).match(/^\.[a-zA-Z0-9]{1,8}$/)
    ? extname(url.pathname).toLowerCase()
    : (contentType?.includes('mp4') ? '.mp4' : contentType?.includes('webm') ? '.webm' : contentType?.includes('quicktime') ? '.mov' : '.bin');
  const name = `agnes-${(input.taskId || 'task').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40) || 'task'}-${sha256.slice(0, 12)}${ext}`;
  const root = workspaceMediaRoot(input.workspaceId);
  await mkdir(root, { recursive: true });
  const out = join(root, name);
  let reused = false;
  try {
    await writeFile(out, buf, { flag: 'wx' });
  } catch (e: any) {
    if (e?.code === 'EEXIST') {
      // Dedupe: same content-addressed name means same bytes.
      const existing = await stat(out).catch(() => null);
      reused = Boolean(existing?.isFile() && existing.size === buf.byteLength);
      if (!reused) throw e;
    } else {
      throw e;
    }
  }
  return { path: out, name, bytes: buf.byteLength, contentType, sha256, reused };
}
