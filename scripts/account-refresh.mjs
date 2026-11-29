import { prisma } from '../dist/lib/db.js';
import { runAccountRefreshScan } from '../dist/src/account-refresh-scheduler.js';
try {
  const ids = [...new Set(process.argv.slice(2))];
  if (!ids.length || ids.length > 10 || ids.some(id=>!/^[A-Za-z0-9_-]{1,64}$/.test(id))) throw new Error('INVALID_WORKSPACES');
  if (process.env.ACCOUNT_REFRESH_ENABLED !== '1') throw new Error('DISABLED');
  for(const id of ids) console.log(JSON.stringify({workspaceId:id,...await runAccountRefreshScan(id)}));
} catch {
  console.error('ACCOUNT_REFRESH_SCAN_FAILED');
  process.exitCode=1;
} finally { await prisma.$disconnect(); }
