import 'dotenv/config';
import { it, expect } from 'vitest';
import { randomBytes } from 'node:crypto';
import { buildServer } from '../src/index.js';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';
import { encryptCredential, decryptCredential, resetMasterKeyCache } from '../src/api-integration-center/crypto.js';
import { rotateWorkspaceCredentials } from '../src/api-integration-center/rotation.js';

it('rotates both tables atomically, preserves payloads and rolls back on corrupt rows', async () => {
  const app = await buildServer();
  const names = ['API_INTEGRATIONS_MASTER_KEY','API_INTEGRATIONS_PREVIOUS_MASTER_KEY'];
  const saved = names.map(n=>process.env[n]);
  let workspaceId: string | undefined;
  try {
    const slug = 'rotation-'+randomBytes(8).toString('hex');
    const signup = await app.inject({method:'POST',url:'/api/auth/signup',payload:{email:slug+'@example.com',password:'password1234',workspaceName:slug,workspaceSlug:slug}});
    expect(signup.statusCode).toBeLessThan(300);
    const id: string = signup.json().workspace.id;
    workspaceId=id;
    const old = randomBytes(32).toString('base64');
    process.env[names[0]]=old;
    delete process.env[names[1]];
    resetMasterKeyCache();
    const fixture = await withWorkspaceTransaction(id,async tx=>{
      const account=await tx.publishingAccount.create({data:{workspaceId:id,platform:'youtube',accountKey:'rotation'}});
      const provider=await tx.apiCredential.create({data:{workspaceId:id,providerKey:'youtube_google',kind:'OAUTH',...encryptCredential({token:'provider-fixture'},id,'youtube_google')}});
      const credential=await tx.publishingAccountCredential.create({data:{workspaceId:id,accountId:account.id,...encryptCredential({token:'account-fixture'},id,'publishing-account:'+account.id)}});
      return {account,provider,credential};
    });
    process.env[names[0]]=randomBytes(32).toString('base64');
    process.env[names[1]]=old;
    resetMasterKeyCache();
    const read=()=>withWorkspaceTransaction(id,async tx=>({provider:await tx.apiCredential.findUnique({where:{id:fixture.provider.id}}),account:await tx.publishingAccountCredential.findUnique({where:{accountId:fixture.account.id}})}));
    expect(await rotateWorkspaceCredentials(id,null)).toEqual({providers:1,accounts:1,applied:false});
    expect((await read()).provider.iv).toBe(fixture.provider.iv);
    await withWorkspaceTransaction(id,tx=>tx.publishingAccountCredential.update({where:{accountId:fixture.account.id},data:{tag:'invalid'}}));
    await expect(rotateWorkspaceCredentials(id,null,true)).rejects.toThrow('CREDENTIAL_DECRYPT_FAILED');
    expect((await read()).provider.iv).toBe(fixture.provider.iv);
    await withWorkspaceTransaction(id,tx=>tx.publishingAccountCredential.update({where:{accountId:fixture.account.id},data:{tag:fixture.credential.tag}}));
    expect(await rotateWorkspaceCredentials(id,null,true)).toEqual({providers:1,accounts:1,applied:true});
    delete process.env[names[1]];
    const rows=await read();
    expect(rows.provider.iv).not.toBe(fixture.provider.iv);
    expect(decryptCredential(rows.provider,id,'youtube_google')).toEqual({token:'provider-fixture'});
    expect(decryptCredential(rows.account,id,'publishing-account:'+fixture.account.id)).toEqual({token:'account-fixture'});
    const events=await withWorkspaceTransaction(id,tx=>tx.auditEvent.findMany({where:{workspaceId:id,type:'credential_key_rotation'}}));
    expect(events).toHaveLength(1);
    expect(JSON.stringify(events)).not.toContain('fixture');
  } finally {
    names.forEach((n,i)=>{if(saved[i]===undefined)delete process.env[n];else process.env[n]=saved[i];});
    resetMasterKeyCache();
    if(workspaceId)await prisma.workspace.deleteMany({where:{id:workspaceId}});
    await app.close();
    await prisma.$disconnect();
  }
}, 30000);
