// Phase J.5 backup archive envelope. Never persist plaintext dumps.
// Format: ASCII "UGCJ1" (5 bytes), random AES-GCM IV (12), ciphertext, tag (16).
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { openSync, closeSync, fstatSync, readSync } from 'node:fs';
import { Transform } from 'node:stream';

export const MAGIC = Buffer.from('UGCJ1');
export const HEADER_LENGTH = MAGIC.length + 12;
const TAG_LENGTH = 16;

export function backupKey(value = process.env.PHASE_J_BACKUP_KEY_BASE64) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9+/]{43}=$/.test(value)) throw new Error('BACKUP_KEY_REQUIRED');
  const key = Buffer.from(value, 'base64');
  if (key.length !== 32 || key.toString('base64') !== value) throw new Error('BACKUP_KEY_REQUIRED');
  return key;
}

export function encryptArchive(key, iv = randomBytes(12)) {
  if (!Buffer.isBuffer(key) || key.length !== 32 || !Buffer.isBuffer(iv) || iv.length !== 12) {
    throw new Error('INVALID_BACKUP_CIPHER');
  }
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const transform = new Transform({
    transform(chunk, _encoding, done) {
      try { this.push(cipher.update(chunk)); done(); } catch (error) { done(error); }
    },
    flush(done) {
      try { this.push(cipher.final()); this.push(cipher.getAuthTag()); done(); }
      catch (error) { done(error); }
    },
  });
  return { header: Buffer.concat([MAGIC, iv]), transform };
}

export function decryptArchive(key, iv, tag) {
  if (!Buffer.isBuffer(key) || key.length !== 32 || iv.length !== 12 || tag.length !== TAG_LENGTH) {
    throw new Error('INVALID_BACKUP_CIPHER');
  }
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return new Transform({
    transform(chunk, _encoding, done) {
      try { this.push(decipher.update(chunk)); done(); } catch (error) { done(error); }
    },
    flush(done) {
      try { this.push(decipher.final()); done(); } catch (error) { done(error); }
    },
  });
}

export function archiveEnvelope(filename) {
  const fd = openSync(filename, 'r');
  try {
    const size = fstatSync(fd).size;
    if (size <= HEADER_LENGTH + TAG_LENGTH) throw new Error('INVALID_BACKUP_ARCHIVE');
    const header = Buffer.alloc(HEADER_LENGTH);
    const tag = Buffer.alloc(TAG_LENGTH);
    if (readSync(fd, header, 0, HEADER_LENGTH, 0) !== HEADER_LENGTH ||
        readSync(fd, tag, 0, TAG_LENGTH, size - TAG_LENGTH) !== TAG_LENGTH ||
        !header.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('INVALID_BACKUP_ARCHIVE');
    return { iv: header.subarray(MAGIC.length), tag, start: HEADER_LENGTH, end: size - TAG_LENGTH - 1 };
  } finally { closeSync(fd); }
}
