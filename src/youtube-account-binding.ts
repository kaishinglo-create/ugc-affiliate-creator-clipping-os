import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { encryptCredential } from './api-integration-center/crypto.js';
import { verifyYouTubeAccountIdentity } from './youtube-account-identity.js';

export async function bindYouTubeAccountToken(workspaceId: string, accountId: string, actor: string, token: {accessToken:string;refreshToken:string;expiresAt:string|null;scopes:string[]}, fetchImpl:typeof fetch=fetch) {
  const account=await withWorkspaceTransaction<{accountKey:string;updatedAt:Date;credential:{iv:string}|null}|null>(workspaceId,tx=>tx.publishingAccount.findFirst({where:{workspaceId,id:accountId,platform:'youtube',status:'ACTIVE'},include:{credential:{select:{iv:true}}}}));
  if(!account)throw new Error('ACCOUNT_NOT_ACTIVE');
  if(!token.refreshToken)throw new Error('ACCOUNT_REFRESH_TOKEN_REQUIRED');
  const channelId=await verifyYouTubeAccountIdentity(token.accessToken,account.accountKey,fetchImpl);
  const expiresAt=token.expiresAt?new Date(token.expiresAt):null;
  if(expiresAt && !Number.isFinite(expiresAt.getTime()))throw new Error('INVALID_TOKEN_EXPIRY');
  const encrypted=encryptCredential({...token,channelId,identityVerified:true},workspaceId,'publishing-account:'+accountId);
  return withWorkspaceTransaction(workspaceId,async tx=>{
    const locked=await tx.publishingAccount.updateMany({where:{workspaceId,id:accountId,platform:'youtube',status:'ACTIVE',accountKey:channelId,updatedAt:account.updatedAt},data:{updatedAt:new Date()}});
    if(locked.count!==1)throw new Error('ACCOUNT_CHANGED_DURING_AUTHORIZATION');
    if(account.credential){
      const changed=await tx.publishingAccountCredential.updateMany({where:{workspaceId,accountId,iv:account.credential.iv},data:{...encrypted,expiresAt,refreshLeaseId:null,refreshLeaseUntil:null,refreshFailures:0,nextRefreshAt:null}});
      if(changed.count!==1)throw new Error('ACCOUNT_CREDENTIAL_CHANGED');
    }else{
      await tx.publishingAccountCredential.create({data:{workspaceId,accountId,...encrypted,expiresAt}});
    }
    await writeAuditEvent({workspaceId,userId:actor,actor,type:'youtube_account_identity_bound',data:{accountId,channelId},tx});
    return {accountId,channelId,identityVerified:true};
  });
}
