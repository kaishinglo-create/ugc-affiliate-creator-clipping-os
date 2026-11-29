import { describe, expect, it } from 'vitest';
import { accountRefreshDelayMs } from '../src/account-refresh-backoff.js';

describe('account refresh backoff',()=>{
  it('increases delay and caps it at one hour',()=>{
    expect([1,2,3,4,100].map(accountRefreshDelayMs)).toEqual([900000,1800000,3600000,3600000,3600000]);
  });
});
