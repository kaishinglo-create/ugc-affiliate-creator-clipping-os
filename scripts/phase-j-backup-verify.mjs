import { createReadStream } from 'node:fs';
import { Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import { archiveEnvelope, backupKey, decryptArchive } from './phase-j-backup-crypto.mjs';

export async function verifyBackup(filename, key = backupKey()) {
  const { iv, tag, start, end } = archiveEnvelope(filename);
  let bytes = 0;
  await pipeline(createReadStream(filename, { start, end }), decryptArchive(key, iv, tag),
    new Writable({ write(chunk, _encoding, done) { bytes += chunk.length; done(); } }));
  return { authenticated: true, plaintextBytes: bytes, restoreVerified: false };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.length !== 3) throw new Error('BACKUP_PATH_REQUIRED');
    console.log(JSON.stringify(await verifyBackup(process.argv[2])));
  } catch {
    console.error('BACKUP_VERIFICATION_FAILED');
    process.exitCode = 1;
  }
}
