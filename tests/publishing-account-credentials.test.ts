import 'dotenv/config';
import { describe, it, expect } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { storeAccountCredential, readAccountCredential, disconnectAccountCredential, accountCredentialStatus } from '../src/publishing-account-credentials.js';

describe('account credential isolation', () => {
  it('isolates two accounts and two workspaces and rejects inactive accounts', async () => {
    const app = await buildServer();
    const ids: string[] = [];
    try {
      for (const suffix of ['a', 'b']) {
        const slug = 'account-credentials-' + Date.now() + '-' + suffix;
        const res = await app.inject({ method: 'POST', url: '/api/auth/signup', payload: {
          email: slug + '@example.com', password: 'password1234', workspaceName: slug, workspaceSlug: slug,
        } });
        expect(res.statusCode).toBeLessThan(300);
        ids.push(res.json().workspace.id);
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
      expect(await accountCredentialStatus(a, accounts[0].id)).toEqual({configured:true,active:true,expiresAt:null,expired:false,identityVerified:false});
      expect(await disconnectAccountCredential(a, accounts[1].id)).toEqual({removed:true,providerRevoked:false});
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
