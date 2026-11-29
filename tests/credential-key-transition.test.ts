import { it, expect } from 'vitest';
import { randomBytes } from 'node:crypto';
import { encryptCredential, decryptCredential, resetMasterKeyCache } from '../src/api-integration-center/crypto.js';

it('reads old credentials only with explicit previous key and writes with current key', () => {
  const names = ['API_INTEGRATIONS_MASTER_KEY','API_INTEGRATIONS_PREVIOUS_MASTER_KEY'];
  const saved = names.map(n => process.env[n]);
  try {
    const old = randomBytes(32).toString('base64');
    process.env[names[0]] = old;
    delete process.env[names[1]];
    resetMasterKeyCache();
    const row = encryptCredential({token:'fixture'},'workspace-a','provider');
    process.env[names[0]] = randomBytes(32).toString('base64');
    resetMasterKeyCache();
    expect(() => decryptCredential(row,'workspace-a','provider')).toThrow('CREDENTIAL_DECRYPT_FAILED');
    process.env[names[1]] = old;
    expect(decryptCredential(row,'workspace-a','provider')).toEqual({token:'fixture'});
    expect(() => decryptCredential(row,'workspace-b','provider')).toThrow('CREDENTIAL_DECRYPT_FAILED');
    const fresh = encryptCredential({token:'new'},'workspace-a','provider');
    delete process.env[names[1]];
    expect(decryptCredential(fresh,'workspace-a','provider')).toEqual({token:'new'});
  } finally {
    names.forEach((n,i) => { if(saved[i]===undefined) delete process.env[n]; else process.env[n]=saved[i]; });
    resetMasterKeyCache();
  }
});
