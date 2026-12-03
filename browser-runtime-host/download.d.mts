export interface DownloadResult {
  fileName: string;
  size: number;
  bytes: Buffer;
}

export interface DownloadOptions {
  fetchImpl?: (url: string, init?: { signal?: AbortSignal; redirect?: string }) => Promise<unknown>;
  maxBytes?: number;
  timeoutMs?: number;
  assertUrl?: (url: string) => void;
}

export interface ResponseDownloadOptions {
  maxBytes?: number;
  assertUrl?: (url: string) => void;
}

export function downloadMaxBytes(): number;
export function sanitizeDownloadFileName(raw: unknown, fallback?: string): string;
export function fileNameFromUrl(raw: string): string;
export function downloadWithFetch(url: string, options?: DownloadOptions): Promise<DownloadResult>;
export function downloadWithResponse(
  response: { ok(): boolean; status: number; url(): string; headers(): Record<string, string>; body(): Promise<Buffer> },
  url: string,
  options?: ResponseDownloadOptions,
): Promise<DownloadResult>;
