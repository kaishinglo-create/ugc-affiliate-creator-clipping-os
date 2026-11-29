import { it, expect, vi } from 'vitest';
import { verifyYouTubeAccountIdentity } from '../src/youtube-account-identity.js';
const channel='UC'+'a'.repeat(22);
it('accepts only a channel returned by the authenticated mine endpoint',async()=>{
  const mock=vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({items:[{id:channel}]})));
  expect(await verifyYouTubeAccountIdentity('fixture',channel,mock)).toBe(channel);
  expect(String(mock.mock.calls[0][0])).toContain('mine=true');
  expect(mock.mock.calls[0][1]?.redirect).toBe('error');
});
it('rejects mismatched channels and provider failures',async()=>{
  for(const response of [new Response(JSON.stringify({items:[]})),new Response('',{status:401}),new Response('invalid')]){
    await expect(verifyYouTubeAccountIdentity('fixture',channel,vi.fn<typeof fetch>().mockResolvedValue(response))).rejects.toThrow('YOUTUBE_IDENTITY_NOT_VERIFIED');
  }
});
