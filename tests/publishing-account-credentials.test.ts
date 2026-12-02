import 'dotenv/config';
import { describe, it, expect } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { storeAccountCredential, readAccountCredential, disconnectAccountCredential, accountCredentialStatus } from '../src/publishing-account-credentials.js';

describe('account credential isolation', () => {
  it('isolates two accounts and two workspaces and rejects inactive accounts', async () => {
    const app = await buildServer();
    const ids: string[] = [];
    const headers: any[] = [];
    try {
      for (const suffix of ['a', 'b']) {
        const slug = 'account-credentials-' + Date.now() + '-' + suffix;
        const res = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: {
          email: slug + '@example.com', password: 'password1234', workspaceName: slug, workspaceSlug: slug,
        } });
        expect(res.statusCode).toBeLessThan(300);
        ids.push(res.json().workspace.id);
        const login = await app.inject({method:'POST',url:'/api/auth/login',payload:{email:slug+'@example.com',password:'password1234'}});
        headers.push({cookie:login.headers['set-cookie'],'x-workspace-id':ids[ids.length-1]});
      }
      const [a,b] = ids;
      const accounts = await withWorkspaceTransaction(a, async tx => Promise.all(['one','two'].map(accountKey => tx.publishingAccount.create({data:{workspaceId:a,platform:'youtube',accountKey}}))));
      await storeAccountCredential(a, accounts[0].id, {refreshToken:'test-token-one'});
      await storeAccountCredential(a, accounts[1].id, {refreshToken:'test-token-two'});
      expect(await readAccountCredential(a, accounts[0].id)).toEqual({refreshToken:'test-token-one'});
      expect(await readAccountCredential(a, accounts[1].id)).toEqual({refreshToken:'test-token-two'});
      expect(await readAccountCredential(b, accounts[0].id)).toBeNull();
      expect(await accountCredentialStatus(b, accounts[0].id)).toBeNull();
      expect(await disconnectAccountCredential(b, accounts[0].id)).toEqual({removed:false,providerRevoked:false});
      expect(await accountCredentialStatus(a, accounts[0].id)).toEqual({configured:true,active:true,expiresAt:null,expired:false,credentialReadable:true,identityVerified:false});
      await storeAccountCredential(a, accounts[0].id, {refreshToken:'test-token-one',identityVerified:true,channelId:'one'},new Date(Date.now()+3600000));
      expect(await accountCredentialStatus(a, accounts[0].id)).toMatchObject({identityVerified:true,credentialReadable:true});
      const listing = await app.inject({method:'GET',url:'/api/publishing/accounts',headers:headers[0]});
      expect(listing.statusCode).toBe(200);
      const listed = listing.json().accounts.find((row:any)=>row.id===accounts[0].id);
      expect(listed).toMatchObject({credentialConfigured:true,credentialReadable:true,identityVerified:true,refreshInProgress:false});
      expect(listing.body).not.toContain('test-token-one');
      expect(listing.body).not.toContain('ciphertext');
      const foreign = await app.inject({method:'GET',url:'/api/publishing/accounts',headers:headers[1]});
      expect(foreign.json().accounts).toEqual([]);
      const url = '/api/publishing/accounts/'+accounts[1].id+'/credential';
      expect((await app.inject({method:'DELETE',url})).statusCode).toBe(401);
      expect((await app.inject({method:'DELETE',url,headers:headers[1]})).statusCode).toBe(404);
      const removed = await app.inject({method:'DELETE',url,headers:headers[0]});
      expect(removed.statusCode).toBe(200);
      expect(removed.json()).toEqual({removed:true,providerRevoked:false,scope:'LOCAL_ONLY'});
      const events = await withWorkspaceTransaction(a, tx => tx.auditEvent.findMany({where:{workspaceId:a,type:'publishing_account_credential_disconnected'}}));
      expect(events).toHaveLength(1);
      expect(JSON.stringify(events)).not.toContain('test-token-two');
      expect(await disconnectAccountCredential(a, accounts[1].id)).toEqual({removed:false,providerRevoked:false});
      expect(await readAccountCredential(a, accounts[1].id)).toBeNull();
      await expect(storeAccountCredential(b, accounts[0].id, {refreshToken:'foreign'})).rejects.toThrow('ACCOUNT_NOT_ACTIVE');
      await withWorkspaceTransaction(a, async tx => {
        const row = await tx.publishingAccountCredential.findUnique({where:{accountId:accounts[0].id}});
        expect(JSON.stringify(row)).not.toContain('test-token-one');
        await tx.publishingAccount.update({where:{id:accounts[0].id},data:{status:'DISABLED'}});
      });
      expect(await readAccountCredential(a, accounts[0].id)).toBeNull();
      await expect(storeAccountCredential(a, accounts[0].id, {refreshToken:'replacement'})).rejects.toThrow('ACCOUNT_NOT_ACTIVE');
    } finally {
      for (const id of ids) await prisma.workspace.deleteMany({where:{id}});
      await app.close();
      await prisma.$disconnect();
    }
  });
});
