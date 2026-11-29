import { withWorkspaceTransaction } from '../../lib/db.js';
import { writeAuditEvent } from '../../lib/audit.js';
import { decryptCredential, encryptCredential, credentialStoreAvailable } from './crypto.js';

export async function rotateWorkspaceCredentials(workspaceId: string, actor: string | null, apply = false) {
  if (!credentialStoreAvailable()) throw new Error('CREDENTIAL_STORE_NOT_CONFIGURED');
  if (apply && !process.env.API_INTEGRATIONS_PREVIOUS_MASTER_KEY) throw new Error('PREVIOUS_KEY_REQUIRED');
  return withWorkspaceTransaction(workspaceId, async tx => {
    const providers = await tx.apiCredential.findMany({where:{workspaceId},take:501});
    const accounts = await tx.publishingAccountCredential.findMany({where:{workspaceId},take:501});
    if (providers.length + accounts.length > 500) throw new Error('ROTATION_BATCH_LIMIT');
    for (const row of providers) {
      const payload = decryptCredential(row,workspaceId,row.providerKey);
      if (!apply) continue;
      const result = await tx.apiCredential.updateMany({
        where:{id:row.id,workspaceId,iv:row.iv,tag:row.tag,ciphertext:row.ciphertext},
        data:encryptCredential(payload,workspaceId,row.providerKey),
      });
      if(result.count!==1) throw new Error('CREDENTIAL_ROTATION_CONFLICT');
    }
    for (const row of accounts) {
      const context = 'publishing-account:'+row.accountId;
      const payload = decryptCredential(row,workspaceId,context);
      if (!apply) continue;
      const result = await tx.publishingAccountCredential.updateMany({
        where:{accountId:row.accountId,workspaceId,iv:row.iv,tag:row.tag,ciphertext:row.ciphertext},
        data:encryptCredential(payload,workspaceId,context),
      });
      if(result.count!==1) throw new Error('CREDENTIAL_ROTATION_CONFLICT');
    }
    const report = {providers:providers.length,accounts:accounts.length,applied:apply};
    if(apply) await writeAuditEvent({workspaceId,userId:actor,actor,runId:null,type:'credential_key_rotation',data:report,tx});
    return report;
  });
}
