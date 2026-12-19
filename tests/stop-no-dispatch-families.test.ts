import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { chmodSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';

const stopFiles: string[] = [];
const dirs: string[] = [];
function raiseStop() {
  const file = `/tmp/opencode/stop-nodisp-${process.pid}-${randomUUID()}`;
  writeFileSync(file, '');
  stopFiles.push(file);
  vi.stubEnv('UGC_STOP_FILE', file);
  return file;
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  for (const f of stopFiles.splice(0)) rmSync(f, { force: true });
  for (const d of dirs.splice(0)) { try { chmodSync(d, 0o755); } catch {} rmSync(d, { recursive: true, force: true }); }
});

describe('STOP no-dispatch (side-effect families)', () => {
  it('media-download: rejects before DNS/fetch when STOP active', async () => {
    raiseStop();
    const dns = vi.fn(async () => [{ address: '93.184.216.34', family: 4 }]);
    const fetchImpl = vi.fn(async () => new Response('x'));
    const { downloadUrlSource } = await import('../src/media-download.js');
    await expect(downloadUrlSource('ws', 'src', { lookup: dns as any, fetchImpl: fetchImpl as any } as any))
      .rejects.toMatchObject({ message: 'STOP_ACTIVE', statusCode: 409 });
    expect(dns).not.toHaveBeenCalled();
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('AI provider: does not send network request when STOP active', async () => {
    raiseStop();
    const fetchImpl = vi.fn(async () => new Response('{}'));
    const { OllamaCloudProvider } = await import('../src/ai/provider.js');
    const provider = new OllamaCloudProvider({ apiKey: 'k', baseUrl: 'https://example.test', fetchImpl: fetchImpl as any, freeOnly: false });
    await expect(provider.chat({ model: 'any', messages: [{ role: 'user', content: 'hi' }] }))
      .rejects.toMatchObject({ name: 'StopGateError' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('AI gateway reserveRequest: blocks before DB reservation when STOP active', async () => {
    raiseStop();
    const { reserveRequest } = await import('../src/ai/gateway.js');
    const err: any = await reserveRequest('ws-1', { workspaceId: 'ws-1', agentKey: 'a', departmentKey: 'd', action: 'x', goalLength: 1 }, 'stub', 'm', false).catch((e: any) => e);
    expect(err?.code === 'AI_STOPPED' || /STOP_ACTIVE|AI_STOPPED/.test(String(err?.message))).toBe(true);
  });

  it('stop gate is fail-closed on EACCES (unreadable STOP path parent)', async () => {
    const dir = `/tmp/opencode/stop-eacces-${process.pid}-${randomUUID()}`;
    mkdirSync(dir, { recursive: true });
    const stopFile = `${dir}/STOP`;
    writeFileSync(stopFile, '');
    chmodSync(dir, 0o000);
    dirs.push(dir);
    vi.stubEnv('UGC_STOP_FILE', stopFile);
    const { stopGateStatus } = await import('../src/stop-gate.js');
    const st = stopGateStatus();
    expect(st.active).toBe(true);
    expect(st.reason).toBe('STOP_CHECK_FAILED');
  });

  it('stop gate treats ENOENT missing file as clear', async () => {
    vi.stubEnv('UGC_STOP_FILE', `/tmp/definitely-missing-stop-${randomUUID()}`);
    const { stopGateStatus } = await import('../src/stop-gate.js');
    const st = stopGateStatus();
    expect(st.active).toBe(false);
    expect(st.reason).toBe('STOP_CLEARED');
  });

  it('jobs.claimDueJobs: returns no claims when STOP active (no dispatch)', async () => {
    raiseStop();
    const { claimDueJobs } = await import('../src/jobs.js');
    const res = await claimDueJobs('any-ws', 'w', { now: new Date(), limit: 5 });
    expect(res).toEqual([]);
  });

  it('jobs.claimJobById: returns null when STOP active (no claim/dispatch)', async () => {
    raiseStop();
    const { claimJobById } = await import('../src/jobs.js');
    const res = await claimJobById('any-job-id', 'worker-1', { workspaceId: 'any-ws' });
    expect(res).toBeNull();
  });
});
