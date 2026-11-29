import { existsSync } from 'node:fs';
import { withWorkspaceTransaction } from '../lib/db.js';
import { isKillSwitchActive } from '../lib/security.js';
import { writeAuditEvent } from '../lib/audit.js';
import { refreshPublishingAccount } from './api-integration-center/service.js';

export function refreshStopped(): boolean {
  return ['STOP','docs/completion/controller/STOP','docs/completion/CONTROLLER_STOP_REQUESTED'].some(path => existsSync(path));
}

/** Explicit workspace scope; reserve attempts durably before calling a provider. */
export async function runAccountRefreshScan(workspaceId: string) {
  const result = { attempted: 0, refreshed: 0, failed: 0, stopped: false };
  if (process.env.ACCOUNT_REFRESH_ENABLED !== '1' || refreshStopped()) return {...result, stopped:true};
  for(let i=0;i<5;i++){
    if(refreshStopped()) return {...result,stopped:true};
    const accountId = await withWorkspaceTransaction<string|null>(workspaceId, async tx => {
      // Serialize reservations across processes for this workspace.
      await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR UPDATE`;
      if(await isKillSwitchActive(workspaceId,tx)) return null;
      const now = new Date();
      const since = new Date(now.getTime()-86400000);
      const attempts = await tx.auditEvent.count({where:{workspaceId,type:'account_refresh_reserved',createdAt:{gte:since}}});
      if(attempts>=48) return null;
      const rows = await tx.publishingAccountCredential.findMany({
        where:{workspaceId,expiresAt:{lte:new Date(now.getTime()+600000)},account:{platform:{in:['youtube','tiktok','instagram']},status:'ACTIVE'},AND:[{OR:[{refreshLeaseUntil:null},{refreshLeaseUntil:{lte:now}}]},{OR:[{nextRefreshAt:null},{nextRefreshAt:{lte:now}}]}]},
        orderBy:{expiresAt:'asc'},take:50,select:{accountId:true}
      });
      for(const row of rows){
        const recent = await tx.auditEvent.findFirst({where:{workspaceId,type:'account_refresh_reserved',createdAt:{gte:new Date(now.getTime()-900000)},data:{path:['accountId'],equals:row.accountId}},select:{id:true}});
        if(recent) continue;
        await writeAuditEvent({workspaceId,actor:'account-refresh-scheduler',type:'account_refresh_reserved',data:{accountId:row.accountId},tx});
        return row.accountId as string;
      }
      return null;
    });
    if(!accountId) break;
    if(refreshStopped() || await withWorkspaceTransaction(workspaceId,tx=>isKillSwitchActive(workspaceId,tx))) return {...result,stopped:true};
    result.attempted++;
    let succeeded=false;
    try{await refreshPublishingAccount(workspaceId,accountId,'account-refresh-scheduler');succeeded=true;result.refreshed++;}
    catch{result.failed++;}
    await withWorkspaceTransaction(workspaceId,tx=>writeAuditEvent({workspaceId,actor:'account-refresh-scheduler',type:'account_refresh_result',data:{accountId,succeeded},tx}));
  }
  return result;
}
