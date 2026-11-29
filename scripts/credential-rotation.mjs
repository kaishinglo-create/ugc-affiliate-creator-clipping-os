#!/usr/bin/env node
const [mode, workspaceId, ...extra] = process.argv.slice(2);
if (!['--dry-run','--apply','--verify-current'].includes(mode) || !/^[A-Za-z0-9_-]{1,64}$/.test(workspaceId ?? '') || extra.length || (mode === '--apply' && process.env.CREDENTIAL_ROTATION_MAINTENANCE !== '1')) {
  console.error('Usage: credential-rotation.mjs --dry-run|--apply|--verify-current WORKSPACE_ID; apply requires CREDENTIAL_ROTATION_MAINTENANCE=1 and stopped writers');
  process.exitCode = 64;
} else {
  if (mode === '--verify-current') delete process.env.API_INTEGRATIONS_PREVIOUS_MASTER_KEY;
  let prisma;
  try {
    ({ prisma } = await import('../dist/lib/db.js'));
    const { rotateWorkspaceCredentials } = await import('../dist/src/api-integration-center/rotation.js');
    const report = await rotateWorkspaceCredentials(workspaceId, null, mode === '--apply');
    console.log(JSON.stringify({workspaceId,mode,...report}));
  } catch {
    console.error('CREDENTIAL_ROTATION_FAILED');
    process.exitCode = 1;
  } finally {
    if (prisma) await prisma.$disconnect();
  }
}
