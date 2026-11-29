import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { link, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { once } from 'node:events';
import { backupKey, encryptArchive } from './phase-j-backup-crypto.mjs';
import { verifyBackup } from './phase-j-backup-verify.mjs';

async function main() {
  const target = process.argv[2];
  if (process.argv.length !== 3 || !target || !process.env.PGDATABASE || !process.env.PGUSER) throw new Error('BACKUP_CONFIGURATION_REQUIRED');
  const key = backupKey();
  const temp = target + '.' + randomUUID() + '.partial';
  const { header, transform } = encryptArchive(key);
  const output = createWriteStream(temp, { flags: 'wx', mode: 0o600 });
  let child;
  try {
    await once(output, 'open');
    output.write(header);
    const env = { ...process.env };
    delete env.PHASE_J_BACKUP_KEY_BASE64;
    child = spawn('pg_dump', ['--format=custom', '--no-password'], { env, stdio: ['ignore', 'pipe', 'ignore'] });
    const completed = once(child, 'close');
    const failed = once(child, 'error').then(([error]) => { throw error; });
    const [result] = await Promise.all([Promise.race([completed, failed]), pipeline(child.stdout, transform, output)]);
    if (result[0] !== 0) throw new Error('PG_DUMP_FAILED');
    await verifyBackup(temp, key);
    await link(temp, target);
    console.log(JSON.stringify({ created: true, authenticated: true, restoreVerified: false }));
  } finally {
    child?.kill();
    output.destroy();
    await unlink(temp).catch(() => {});
  }
}
main().catch(() => { console.error('BACKUP_CREATION_FAILED'); process.exitCode = 1; });
