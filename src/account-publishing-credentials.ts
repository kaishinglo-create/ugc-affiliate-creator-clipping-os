import { withWorkspaceTransaction } from '../lib/db.js';
import { decryptCredential } from './api-integration-center/crypto.js';

type Platform='youtube'|'tiktok'|'instagram';
const providerKeys={youtube:'youtube_google',tiktok:'tiktok',instagram:'instagram_meta'} as const;

/** Internal secret projection. Never return this object from an HTTP route. */
export function projectAccountPublishingCredential(workspaceId:string,platform:Platform,accountKey:string,row:any,now=Date.now()){
  if(!row || row.workspaceId!==workspaceId || row.platform!==platform || row.accountKey!==accountKey || row.status!=='ACTIVE' || !row.credential)return null;
  const c=row.credential;
  if(c.workspaceId!==workspaceId || c.accountId!==row.id || !c.expiresAt || new Date(c.expiresAt).getTime()<=now+60000 || !Number.isFinite(new Date(c.expiresAt).getTime()) || (c.refreshLeaseUntil && new Date(c.refreshLeaseUntil).getTime()>now))return null;
  try{
    const p=decryptCredential(c,workspaceId,'publishing-account:'+row.id);
    if(p.identityVerified!==true || (platform==='youtube'?p.channelId!==accountKey:p.platform!==platform||p.providerAccountId!==accountKey))return null;
    if(typeof p.accessToken!=='string' || !p.accessToken.trim() || /[\r\n]/.test(p.accessToken))return null;
    const requiredScope=platform==='youtube'?'https://www.googleapis.com/auth/youtube.upload':platform==='tiktok'?'video.publish':'instagram_content_publish';
    const granted=Array.isArray(p.scopes)?p.scopes.filter((v:unknown)=>typeof v==='string'):[];
    if(!granted.includes(requiredScope))return null;
    return {accountId:row.id,accountKey,platform,revision:c.iv,accessToken:p.accessToken,expiresAt:new Date(c.expiresAt)};
  }catch{return null;}
}

export async function resolveAccountPublishingCredential(workspaceId:string,platform:Platform,accountKey:string){
  if(!accountKey || !Object.hasOwn(providerKeys,platform))return null;
  return withWorkspaceTransaction(workspaceId,async tx=>{
    const connection=await tx.apiConnection.findUnique({where:{workspaceId_providerKey:{workspaceId,providerKey:providerKeys[platform]}}});
    if(connection?.enabled===false)return null;
    const row=await tx.publishingAccount.findFirst({where:{workspaceId,platform,accountKey,status:'ACTIVE'},include:{credential:true}});
    return projectAccountPublishingCredential(workspaceId,platform,accountKey,row);
  });
}
