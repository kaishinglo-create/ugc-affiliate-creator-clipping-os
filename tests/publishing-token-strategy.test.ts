import {describe,it,expect,vi} from 'vitest';
import {publishingTokenStrategy,type LivePublishingRequest} from '../src/publishing-adapters.js';

describe('account-specific publishing token strategy',()=>{
  it('uses only named credential and refuses cross-account refresh on 401',async()=>{
    const legacyRefresh=vi.fn(async()=> 'unrelated-workspace-token');
    for(const platform of ['youtube','tiktok','instagram'] as const){
      const strategy=publishingTokenStrategy({platform,accountAccessToken:'named-access'} as LivePublishingRequest,legacyRefresh);
      await expect(strategy.initial()).resolves.toBe('named-access');
      await expect(strategy.refresh()).rejects.toMatchObject({code:'TOKEN_EXPIRED'});
    }
    expect(legacyRefresh).not.toHaveBeenCalled();
  });
  it('retains existing behavior for explicitly unnamed legacy requests',async()=>{
    const legacyRefresh=vi.fn(async()=> 'workspace-token');
    const strategy=publishingTokenStrategy({platform:'youtube'} as LivePublishingRequest,legacyRefresh);
    await expect(strategy.initial()).resolves.toBe('workspace-token');
    await expect(strategy.refresh()).resolves.toBe('workspace-token');
    expect(legacyRefresh).toHaveBeenCalledTimes(2);
  });
  it('rejects malformed named token rather than falling back',()=>{
    const legacyRefresh=vi.fn(async()=> 'workspace-token');
    expect(()=>publishingTokenStrategy({platform:'tiktok',accountAccessToken:'bad\nname'} as LivePublishingRequest,legacyRefresh)).toThrow();
    expect(legacyRefresh).not.toHaveBeenCalled();
  });
});
