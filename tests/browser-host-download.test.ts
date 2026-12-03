import { describe, it, expect, vi } from 'vitest';
import {
  downloadMaxBytes,
  downloadWithFetch,
  downloadWithResponse,
  fileNameFromUrl,
  sanitizeDownloadFileName,
} from '../browser-runtime-host/download.mjs';

function webResponse(bytes: Buffer, options: { status?: number; finalUrl?: string; declared?: string } = {}) {
  const status = options.status ?? 200;
  const headers = new Headers();
  if (options.declared !== undefined) headers.set('content-length', options.declared);
  const midpoint = Math.ceil(bytes.length / 2);
  const chunks = [bytes.subarray(0, midpoint), bytes.subarray(midpoint)];
  let index = 0;
  return {
    ok: status >= 200 && status < 300,
    status,
    url: options.finalUrl ?? 'https://media.example.net/clip%20one.mp4',
    headers,
    body: {
      getReader: () => ({
        read: async () => index < chunks.length ? { done: false, value: chunks[index++] } : { done: true, value: undefined },
        cancel: async () => {},
      }),
    },
    arrayBuffer: async () => bytes,
  };
}

function playwrightResponse(bytes: Buffer, options: { status?: number; finalUrl?: string; declared?: string } = {}) {
  const status = options.status ?? 200;
  return {
    ok: () => status >= 200 && status < 300,
    status,
    url: () => options.finalUrl ?? 'https://media.example.net/report.pdf',
    headers: () => options.declared ? { 'content-length': options.declared } : {},
    body: async () => bytes,
  };
}

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  await expect(promise).rejects.toThrow(code);
}

describe('browser runtime host download helper', () => {
  it('has a bounded default cap', () => {
    expect(downloadMaxBytes()).toBeGreaterThan(0);
    expect(downloadMaxBytes()).toBeLessThanOrEqual(64 * 1024 * 1024);
  });

  it('sanitizes untrusted file names to basenames inside the workspace name rules', () => {
    expect(sanitizeDownloadFileName('../../etc/passwd')).toBe('passwd');
    expect(sanitizeDownloadFileName('..')).toBe('download');
    expect(sanitizeDownloadFileName('C:\\tmp\\evil.sh')).toBe('evil.sh');
    expect(sanitizeDownloadFileName('a..b')).toBe('a.b');
    expect(sanitizeDownloadFileName('name with spaces.mp4')).toBe('name_with_spaces.mp4');
    expect(sanitizeDownloadFileName('x'.repeat(300)).length).toBeLessThanOrEqual(128);
  });

  it('decodes URL path segments safely', () => {
    expect(fileNameFromUrl('https://example.net/path/clip%20one.mp4?token=abc')).toBe('clip_one.mp4');
    expect(fileNameFromUrl('not a url')).toBe('download');
  });

  it('returns real bytes through an injected fetch (positive)', async () => {
    const bytes = Buffer.from('real-download-bytes');
    const result = await downloadWithFetch('https://media.example.net/clip%20one.mp4', {
      fetchImpl: vi.fn(async () => webResponse(bytes)) as any,
    });
    expect(result.size).toBe(bytes.length);
    expect(result.fileName).toBe('clip_one.mp4');
    expect(Buffer.compare(result.bytes, bytes)).toBe(0);
  });

  it('rejects HTTP errors with a stable code (negative)', async () => {
    await expectCode(downloadWithFetch('https://media.example.net/missing.mp4', {
      fetchImpl: vi.fn(async () => webResponse(Buffer.alloc(0), { status: 404 })) as any,
    }), 'DOWNLOAD_HTTP_404');
  });

  it('rejects empty responses (negative)', async () => {
    await expectCode(downloadWithFetch('https://media.example.net/empty.bin', {
      fetchImpl: vi.fn(async () => webResponse(Buffer.alloc(0))) as any,
    }), 'DOWNLOAD_EMPTY');
  });

  it('rejects oversized declared content-length before reading the body (negative)', async () => {
    await expectCode(downloadWithFetch('https://media.example.net/big.bin', {
      fetchImpl: vi.fn(async () => webResponse(Buffer.from('small'), { declared: '999999999' })) as any,
      maxBytes: 1024,
    }), 'DOWNLOAD_TOO_LARGE');
  });

  it('stops streaming when the cap is exceeded without a content-length (negative)', async () => {
    await expectCode(downloadWithFetch('https://media.example.net/big.bin', {
      fetchImpl: vi.fn(async () => webResponse(Buffer.alloc(4096, 1))) as any,
      maxBytes: 1024,
    }), 'DOWNLOAD_TOO_LARGE');
  });

  it('maps transport failures to DOWNLOAD_FAILED (negative)', async () => {
    await expectCode(downloadWithFetch('https://media.example.net/offline.bin', {
      fetchImpl: vi.fn(async () => { throw new Error('socket hang up'); }) as any,
    }), 'DOWNLOAD_FAILED');
  });

  it('re-validates the final URL after redirects (negative)', async () => {
    await expectCode(downloadWithFetch('https://media.example.net/ok.bin', {
      fetchImpl: vi.fn(async () => webResponse(Buffer.from('bytes'), { finalUrl: 'http://127.0.0.1/admin' })) as any,
      assertUrl: () => { throw new Error('URL_HOST_NOT_ALLOWED'); },
    }), 'URL_HOST_NOT_ALLOWED');
  });

  it('returns real bytes from a Playwright APIResponse (positive)', async () => {
    const bytes = Buffer.from('%PDF-1.4 report');
    const result = await downloadWithResponse(playwrightResponse(bytes) as any, 'https://media.example.net/report.pdf');
    expect(result.fileName).toBe('report.pdf');
    expect(result.size).toBe(bytes.length);
    expect(Buffer.compare(result.bytes, bytes)).toBe(0);
  });

  it('rejects Playwright HTTP errors and empty bodies (negative)', async () => {
    await expectCode(downloadWithResponse(playwrightResponse(Buffer.from('x'), { status: 500 }) as any, 'https://media.example.net/report.pdf'), 'DOWNLOAD_HTTP_500');
    await expectCode(downloadWithResponse(playwrightResponse(Buffer.alloc(0)) as any, 'https://media.example.net/report.pdf'), 'DOWNLOAD_EMPTY');
  });
});
