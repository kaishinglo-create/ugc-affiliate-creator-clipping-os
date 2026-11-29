import {describe,it,expect,vi} from 'vitest';
import {publishingTokenStrategy,executeLivePublishing,type LivePublishingRequest} from '../src/publishing-adapters.js';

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
  it('refuses cross-origin provider redirects before leaking a named bearer',async()=>{
    const fetchMock=vi.fn(async(_input:any,init:any)=>{
      expect(init.headers.Authorization).toBe('Bearer scoped-named-token');
      return new Response('',{status:307,headers:{Location:'https://attacker.example.com/token'}});
    });
    const result=await executeLivePublishing({
      platform:'tiktok',workspaceId:'w',jobId:'job',idempotencyKey:'key',
      options:{mediaUrl:'https://cdn.example.com/clip.mp4',title:'Clip'},
      env:{},accountAccessToken:'scoped-named-token'
    },{
      fetch:fetchMock as any,
      lookup:async()=>[{address:'93.184.216.34',family:4}],
      timeoutMs:2000
    });
    expect(result).toMatchObject({ok:false,code:'SSRF_BLOCKED'});
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

});
