import { describe,it,expect,vi,afterEach } from 'vitest';
vi.mock('../src/api-integration-center/crypto.js',()=>({decryptCredential:vi.fn()}));
import { decryptCredential } from '../src/api-integration-center/crypto.js';
import { projectAccountPublishingCredential } from '../src/account-publishing-credentials.js';
const now=1700000000000;
const row={id:'a',workspaceId:'w',platform:'youtube',accountKey:'channel',status:'ACTIVE',credential:{workspaceId:'w',accountId:'a',iv:'rev',expiresAt:new Date(now+120000)}};
describe('named publishing credential projection',()=>{
  afterEach(()=>vi.resetAllMocks());
  it('uses only the exact verified account token',()=>{
    vi.mocked(decryptCredential).mockReturnValue({identityVerified:true,channelId:'channel',accessToken:'token',scopes:['https://www.googleapis.com/auth/youtube.upload']});
    expect(projectAccountPublishingCredential('w','youtube','channel',row,now)).toMatchObject({accountId:'a',revision:'rev',accessToken:'token'});
    expect(projectAccountPublishingCredential('other','youtube','channel',row,now)).toBeNull();
    expect(projectAccountPublishingCredential('w','youtube','other',row,now)).toBeNull();
  });
  it('rejects grants that lack explicit publishing permission',()=>{
    vi.mocked(decryptCredential).mockReturnValue({identityVerified:true,channelId:'channel',accessToken:'token',scopes:['https://www.googleapis.com/auth/youtube.readonly']});
    expect(projectAccountPublishingCredential('w','youtube','channel',row,now)).toBeNull();
    const tiktok={...row,platform:'tiktok',accountKey:'open-id'};
    vi.mocked(decryptCredential).mockReturnValue({identityVerified:true,platform:'tiktok',providerAccountId:'open-id',accessToken:'token',scopes:['user.info.basic']});
    expect(projectAccountPublishingCredential('w','tiktok','open-id',tiktok,now)).toBeNull();
    const ig={...row,platform:'instagram',accountKey:'ig-id'};
    vi.mocked(decryptCredential).mockReturnValue({identityVerified:true,platform:'instagram',providerAccountId:'ig-id',accessToken:'token',scopes:['instagram_basic']});
    expect(projectAccountPublishingCredential('w','instagram','ig-id',ig,now)).toBeNull();
    vi.mocked(decryptCredential).mockReturnValue({identityVerified:true,platform:'instagram',providerAccountId:'ig-id',accessToken:'token',scopes:['instagram_content_publish']});
    expect(projectAccountPublishingCredential('w','instagram','ig-id',ig,now)).toMatchObject({accountKey:'ig-id',accessToken:'token'});
  });
  it('fails closed on expired, refreshing, disabled or mismatched credentials',()=>{
    vi.mocked(decryptCredential).mockReturnValue({identityVerified:true,channelId:'other',accessToken:'token',scopes:['https://www.googleapis.com/auth/youtube.upload']});
    expect(projectAccountPublishingCredential('w','youtube','channel',row,now)).toBeNull();
    vi.mocked(decryptCredential).mockReturnValue({identityVerified:true,channelId:'channel',accessToken:'token',scopes:['https://www.googleapis.com/auth/youtube.upload']});
    expect(projectAccountPublishingCredential('w','youtube','channel',row,now+120000)).toBeNull();
    expect(projectAccountPublishingCredential('w','youtube','channel',{...row,status:'DISABLED'},now)).toBeNull();
    expect(projectAccountPublishingCredential('w','youtube','channel',{...row,credential:{...row.credential,refreshLeaseUntil:new Date(now+10000)}},now)).toBeNull();
  });
});
