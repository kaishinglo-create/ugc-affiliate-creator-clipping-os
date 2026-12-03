import { writeAuditEvent } from '../lib/audit.js';
import { withWorkspaceTransaction } from '../lib/db.js';
import { encryptCredential, decryptCredential } from './api-integration-center/crypto.js';

function context(accountId: string): string {
  return 'publishing-account:' + accountId;
}

/** Internal primitive only. Callers must establish provider identity before saving. */
export async function storeAccountCredential(workspaceId: string, accountId: string, payload: Record<string, unknown>, expiresAt: Date | null = null): Promise<void> {
  const encrypted = encryptCredential(payload, workspaceId, context(accountId));
  await withWorkspaceTransaction(workspaceId, async (tx) => {
    const account = await tx.publishingAccount.findFirst({ where: { workspaceId, id: accountId, status: 'ACTIVE' } });
    if (!account) throw new Error('ACCOUNT_NOT_ACTIVE');
    await tx.publishingAccountCredential.upsert({
      where: { workspaceId_accountId: { workspaceId, accountId } },
      create: { workspaceId, accountId, ...encrypted, expiresAt },
      update: { ...encrypted, expiresAt },
    });
  });
}

export async function readAccountCredential(workspaceId: string, accountId: string): Promise<Record<string, unknown> | null> {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const row = await tx.publishingAccountCredential.findFirst({
      where: { workspaceId, accountId, account: { status: 'ACTIVE' } },
    });
    if (!row) return null;
    return decryptCredential(row, workspaceId, context(accountId));
  });
}

/** Local deletion only; does not claim revocation at the external provider. */
export async function disconnectAccountCredential(workspaceId: string, accountId: string, actor: string | null = null): Promise<{ removed: boolean; providerRevoked: false }> {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const deleted = await tx.publishingAccountCredential.deleteMany({ where: { workspaceId, accountId } });
    if (deleted.count === 1) await writeAuditEvent({ workspaceId, userId: actor, actor, type: 'publishing_account_credential_disconnected', data: { accountId, scope: 'LOCAL_ONLY', providerRevoked: false }, tx });
    return { removed: deleted.count === 1, providerRevoked: false };
  });
}

/** Safe metadata for future account management routes; never returns token material. */
export async function accountCredentialStatus(workspaceId: string, accountId: string) {
  return withWorkspaceTransaction(workspaceId, async (tx) => {
    const account = await tx.publishingAccount.findFirst({
      where: { workspaceId, id: accountId },
      select: { id: true, status: true, platform: true, accountKey: true, credential: { select: { expiresAt: true, ciphertext: true, iv: true, tag: true } } },
    });
    if (!account) return null;
    const expiresAt = account.credential?.expiresAt ?? null;
    // One credential resolver: the metadata helper performs the real,
    // fail-closed identity check instead of a hard-coded false.
    const metadata = accountCredentialMetadata(workspaceId, account);
    return {
      configured: metadata.credentialConfigured,
      active: account.status === 'ACTIVE',
      expiresAt,
      expired: expiresAt !== null && expiresAt.getTime() <= Date.now(),
      credentialReadable: metadata.credentialReadable,
      identityVerified: metadata.identityVerified,
    };
  });
}

/** Return metadata only. A successful past identity check is not a live health probe. */
export function accountCredentialMetadata(workspaceId:string, account:any) {
  const credential=account.credential;
  let identityVerified=false;
  let readable=false;
  if(credential){
    try {
      const payload=decryptCredential(credential,workspaceId,context(account.id));
      readable=true;
      identityVerified=payload.identityVerified===true && (account.platform==='youtube' ? payload.channelId===account.accountKey : (account.platform==='tiktok'||account.platform==='instagram') && payload.platform===account.platform && payload.providerAccountId===account.accountKey);
    } catch { /* unreadable credentials must never be shown as verified */ }
  }
  return {
    credentialConfigured:Boolean(credential),
    credentialReadable:readable,
    credentialExpiresAt:credential?.expiresAt??null,
    identityVerified,
    refreshInProgress:Boolean(credential?.refreshLeaseUntil && new Date(credential.refreshLeaseUntil).getTime()>Date.now()),
    nextRefreshAt:credential?.nextRefreshAt??null,
    refreshFailures:credential?.refreshFailures??0
  };
}
