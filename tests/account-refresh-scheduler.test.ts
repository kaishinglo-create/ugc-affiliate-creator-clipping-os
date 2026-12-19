import { randomUUID } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(()=>({
  stat:vi.fn(), transaction:vi.fn(), kill:vi.fn(), audit:vi.fn(), refresh:vi.fn(),
  tx:{$queryRaw:vi.fn(),auditEvent:{count:vi.fn(),findFirst:vi.fn()},publishingAccountCredential:{findMany:vi.fn()}}
}));
const enoent = () => Object.assign(new Error('ENOENT'), { code: 'ENOENT' });
vi.mock('node:fs',async importOriginal=>({...await importOriginal<typeof import('node:fs')>(),statSync:mocks.stat}));
vi.mock('../lib/db.js',()=>({withWorkspaceTransaction:mocks.transaction}));
vi.mock('../lib/security.js',()=>({isKillSwitchActive:mocks.kill}));
vi.mock('../lib/audit.js',()=>({writeAuditEvent:mocks.audit}));
vi.mock('../src/api-integration-center/service.js',()=>({refreshPublishingAccount:mocks.refresh}));
import { runAccountRefreshScan } from '../src/account-refresh-scheduler.js';

describe('account refresh scheduler safeguards',()=>{
  let stopFile = '';
  beforeEach(()=>{
    vi.resetAllMocks();
    vi.stubEnv('ACCOUNT_REFRESH_ENABLED','1');
    // Deterministic clear state: isolated missing STOP path (ENOENT => clear),
    // independent of any repo STOP flag. The gate probes via statSync
    // (fail-closed), so mocking existsSync alone cannot simulate STOP.
    vi.stubEnv('UGC_STOP_FILE', `/tmp/opencode/acct-refresh-no-stop-${randomUUID()}`);
    mocks.exists.mockReturnValue(false);
    mocks.stat.mockImplementation(()=>{ throw enoent(); }); // STOP absent
    mocks.transaction.mockImplementation(async (_id,fn)=>fn(mocks.tx));
    mocks.kill.mockResolvedValue(false);
    mocks.tx.auditEvent.count.mockResolvedValue(0);
    mocks.tx.auditEvent.findFirst.mockResolvedValue(null);
    mocks.tx.publishingAccountCredential.findMany.mockResolvedValue([]);
  });
  afterEach(()=>{ vi.unstubAllEnvs(); if(stopFile) rmSync(stopFile,{force:true}); stopFile=''; });
  it('does not access DB when disabled or STOP is present',async()=>{
    vi.stubEnv('ACCOUNT_REFRESH_ENABLED','0');
    expect((await runAccountRefreshScan('ws')).stopped).toBe(true);
    vi.stubEnv('ACCOUNT_REFRESH_ENABLED','1');
    stopFile = `/tmp/opencode/acct-refresh-stop-${randomUUID()}`;
    writeFileSync(stopFile, '');
    vi.stubEnv('UGC_STOP_FILE', stopFile);
    mocks.stat.mockReturnValue({} as any); // STOP present
    expect((await runAccountRefreshScan('ws')).stopped).toBe(true);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
  it('fails closed when STOP state cannot be determined (EACCES/EPERM/unexpected)',async()=>{
    for (const code of ['EACCES','EPERM','EIO']) {
      vi.resetAllMocks();
      vi.stubEnv('ACCOUNT_REFRESH_ENABLED','1');
      mocks.stat.mockImplementation(()=>{ throw Object.assign(new Error(code), { code }); });
      mocks.transaction.mockImplementation(async (_id,fn)=>fn(mocks.tx));
      mocks.kill.mockResolvedValue(false);
      mocks.tx.auditEvent.count.mockResolvedValue(0);
      mocks.tx.auditEvent.findFirst.mockResolvedValue(null);
      mocks.tx.publishingAccountCredential.findMany.mockResolvedValue([]);
      expect((await runAccountRefreshScan('ws')).stopped).toBe(true);
      expect(mocks.transaction).not.toHaveBeenCalled();
      expect(mocks.refresh).not.toHaveBeenCalled();
    }
  });
  it('does not call provider under kill switch or exhausted budget',async()=>{
    mocks.kill.mockResolvedValue(true);
    await runAccountRefreshScan('ws');
    mocks.kill.mockResolvedValue(false);
    mocks.tx.auditEvent.count.mockResolvedValue(48);
    await runAccountRefreshScan('ws');
    expect(mocks.refresh).not.toHaveBeenCalled();
    expect(mocks.tx.publishingAccountCredential.findMany).not.toHaveBeenCalled();
  });
  it('reserves an attempt before provider call and skips recently reserved account',async()=>{
    mocks.tx.publishingAccountCredential.findMany.mockResolvedValue([{accountId:'a'}]);
    mocks.tx.auditEvent.findFirst.mockResolvedValueOnce(null).mockResolvedValue({id:'reserved'});
    mocks.refresh.mockRejectedValue(new Error('secret-provider-error'));
    expect(await runAccountRefreshScan('ws')).toEqual({attempted:1,refreshed:0,failed:1,stopped:false});
    expect(mocks.refresh).toHaveBeenCalledExactlyOnceWith('ws','a','account-refresh-scheduler');
    expect(mocks.audit.mock.invocationCallOrder[0]).toBeLessThan(mocks.refresh.mock.invocationCallOrder[0]);
    expect(JSON.stringify(mocks.audit.mock.calls)).not.toContain('secret-provider-error');
    expect(mocks.tx.publishingAccountCredential.findMany.mock.calls[0][0].where.workspaceId).toBe('ws');
  });
});
