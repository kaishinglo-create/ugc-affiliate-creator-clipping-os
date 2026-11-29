import { withWorkspaceTransaction } from '../lib/db.js';
import { writeAuditEvent } from '../lib/audit.js';
import { encryptCredential } from './api-integration-center/crypto.js';

type Platform='tiktok'|'instagram';
type Token={accessToken:string;refreshToken:string;expiresAt:string|null;scopes:string[]};

export async function verifySocialIdentity(platform:Platform, expected:string, accessToken:string, fetchImpl:typeof fetch=fetch):Promise<string>{
  if(!expected || !accessToken || /[\r\n]/.test(accessToken))throw new Error('INVALID_ACCOUNT_IDENTITY');
  // Meta /me is a Facebook user, not an Instagram professional account.
  const url=platform==='tiktok'
    ? 'https://open.tiktokapis.com/v2/user/info/?fields=open_id'
    : 'https://graph.facebook.com/v21.0/me/accounts?fields=instagram_business_account{id}&limit=100';
  try {
    const response=await fetchImpl(url,{headers:{Authorization:'Bearer '+accessToken},redirect:'error',signal:AbortSignal.timeout(10000)});
    if(!response.ok)throw new Error('IDENTITY_LOOKUP_FAILED');
    const data=await response.json() as any;
    const matches=platform==='tiktok'
      ? data?.error?.code==='ok' && data?.data?.user?.open_id===expected
      : Array.isArray(data?.data) && data.data.some((page:any)=>page?.instagram_business_account?.id===expected);
    if(!matches)throw new Error('ACCOUNT_IDENTITY_MISMATCH');
    return expected;
  }catch{throw new Error('SOCIAL_IDENTITY_NOT_VERIFIED');}
}

export async function bindSocialAccountToken(workspaceId:string,accountId:string,actor:string,platform:Platform,token:Token,fetchImpl:typeof fetch=fetch){
  const account=await withWorkspaceTransaction<{accountKey:string;updatedAt:Date;credential:{iv:string}|null}|null>(workspaceId,tx=>tx.publishingAccount.findFirst({where:{workspaceId,id:accountId,platform,status:'ACTIVE'},include:{credential:{select:{iv:true}}}}));
  if(!account)throw new Error('ACCOUNT_NOT_ACTIVE');
  if(platform==='tiktok' && !token.refreshToken)throw new Error('ACCOUNT_REFRESH_TOKEN_REQUIRED');
  const providerAccountId=await verifySocialIdentity(platform,account.accountKey,token.accessToken,fetchImpl);
  const expiresAt=token.expiresAt?new Date(token.expiresAt):null;
  if(expiresAt && !Number.isFinite(expiresAt.getTime()))throw new Error('INVALID_TOKEN_EXPIRY');
  const encrypted=encryptCredential({...token,platform,providerAccountId,identityVerified:true},workspaceId,'publishing-account:'+accountId);
  return withWorkspaceTransaction(workspaceId,async tx=>{
    const locked=await tx.publishingAccount.updateMany({where:{workspaceId,id:accountId,platform,status:'ACTIVE',accountKey:providerAccountId,updatedAt:account.updatedAt},data:{updatedAt:new Date()}});
    if(locked.count!==1)throw new Error('ACCOUNT_CHANGED_DURING_AUTHORIZATION');
    if(account.credential){
      const changed=await tx.publishingAccountCredential.updateMany({where:{workspaceId,accountId,iv:account.credential.iv},data:{...encrypted,expiresAt,refreshLeaseId:null,refreshLeaseUntil:null,refreshFailures:0,nextRefreshAt:null}});
      if(changed.count!==1)throw new Error('ACCOUNT_CREDENTIAL_CHANGED');
    }else await tx.publishingAccountCredential.create({data:{workspaceId,accountId,...encrypted,expiresAt}});
    await writeAuditEvent({workspaceId,userId:actor,actor,type:'social_account_identity_bound',data:{accountId,platform,providerAccountId},tx});
    return {accountId,platform,providerAccountId,identityVerified:true};
  });
}
