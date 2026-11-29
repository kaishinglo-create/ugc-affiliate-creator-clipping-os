import { describe,it,expect,vi,afterEach } from 'vitest';
vi.mock('../src/api-integration-center/crypto.js',()=>({decryptCredential:vi.fn()}));
import { decryptCredential } from '../src/api-integration-center/crypto.js';
import { projectAccountPublishingCredential } from '../src/account-publishing-credentials.js';
const now=1700000000000;
const row={id:'a',workspaceId:'w',platform:'youtube',accountKey:'channel',status:'ACTIVE',credential:{workspaceId:'w',accountId:'a',iv:'rev',expiresAt:new Date(now+120000)}};
describe('named publishing credential projection',()=>{
  afterEach(()=>vi.resetAllMocks());
  it('uses only the exact verified account token',()=>{
    vi.mocked(decryptCredential).mockReturnValue({identityVerified:true,channelId:'channel',accessToken:'token'});
    expect(projectAccountPublishingCredential('w','youtube','channel',row,now)).toMatchObject({accountId:'a',revision:'rev',accessToken:'token'});
    expect(projectAccountPublishingCredential('other','youtube','channel',row,now)).toBeNull();
    expect(projectAccountPublishingCredential('w','youtube','other',row,now)).toBeNull();
  });
  it('fails closed on expired, refreshing, disabled or mismatched credentials',()=>{
    vi.mocked(decryptCredential).mockReturnValue({identityVerified:true,channelId:'other',accessToken:'token'});
    expect(projectAccountPublishingCredential('w','youtube','channel',row,now)).toBeNull();
    vi.mocked(decryptCredential).mockReturnValue({identityVerified:true,channelId:'channel',accessToken:'token'});
    expect(projectAccountPublishingCredential('w','youtube','channel',row,now+120000)).toBeNull();
    expect(projectAccountPublishingCredential('w','youtube','channel',{...row,status:'DISABLED'},now)).toBeNull();
    expect(projectAccountPublishingCredential('w','youtube','channel',{...row,credential:{...row.credential,refreshLeaseUntil:new Date(now+10000)}},now)).toBeNull();
  });
});
