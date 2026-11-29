import { describe,expect,it,vi } from 'vitest';
import { verifySocialIdentity } from '../src/social-account-binding.js';
const response=(body:unknown)=>vi.fn(async()=>new Response(JSON.stringify(body),{status:200}));
describe('social account identity',()=>{
  it('requires matching TikTok open_id and successful provider status',async()=>{
    const f=response({error:{code:'ok'},data:{user:{open_id:'target'}}});
    await expect(verifySocialIdentity('tiktok','target','token',f)).resolves.toBe('target');
    await expect(verifySocialIdentity('tiktok','other','token',f)).rejects.toThrow('SOCIAL_IDENTITY_NOT_VERIFIED');
  });
  it('requires Instagram professional account linked to an authorized page',async()=>{
    const f=response({data:[{instagram_business_account:{id:'123'}}]});
    await expect(verifySocialIdentity('instagram','123','token',f)).resolves.toBe('123');
    await expect(verifySocialIdentity('instagram','123','token',response({id:'123'}))).rejects.toThrow('SOCIAL_IDENTITY_NOT_VERIFIED');
  });
});
