import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
import { encryptArchive } from './phase-j-backup-crypto.mjs';
import { verifyBackup } from './phase-j-backup-verify.mjs';

test('encrypted archive verifies and rejects tampering and wrong keys', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ugc-backup-test-'));
  try {
    const file = join(dir, 'archive');
    const key = randomBytes(32);
    const data = randomBytes(8192);
    const { header, transform } = encryptArchive(key);
    const chunks = [header];
    for await (const chunk of Readable.from([data]).pipe(transform)) chunks.push(chunk);
    await writeFile(file, Buffer.concat(chunks));
    assert.deepEqual(await verifyBackup(file, key), { authenticated: true, plaintextBytes: data.length, restoreVerified: false });
    await assert.rejects(verifyBackup(file, randomBytes(32)));
    const damaged = await readFile(file);
    damaged[32] ^= 1;
    await writeFile(file, damaged);
    await assert.rejects(verifyBackup(file, key));
  } finally { await rm(dir, { recursive: true, force: true }); }
});
