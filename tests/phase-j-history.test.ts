import { describe, it, expect } from 'vitest';
import { mkdtemp, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { workspaceHistory } from '../src/phase-j-history.js';

describe('Phase J history', () => {
  it('returns only selected workspace metrics and skips malformed and linked records', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'ugc-history-test-'));
    const name = (n: number) => '2026-11-29T07-00-00.000Z-00000000-0000-0000-0000-'+String(n).padStart(12,'0')+'.json';
    const sample = (workspaceId: string, queued: number) => ({ workspaceId, measuredAt: '2026-11-29T07:00:00Z', jobs: { queued, deadLetter: 0 }, incidents: { criticalOpen: 0 }, privateValue: 'must-not-leak' });
    try {
      await writeFile(join(dir,name(1)), JSON.stringify({report:{host:{privateValue:'host-secret'},workspaces:[sample('a',2),sample('b',99)]}}));
      await writeFile(join(dir,name(2)), '{');
      await symlink(join(dir,name(1)),join(dir,name(3)));
      await writeFile(join(dir,name(4)),JSON.stringify({report:{workspaces:[sample('a',-1)]}}));
      expect(await workspaceHistory('a',dir)).toEqual({workspaceId:'a',available:true,samples:[{measuredAt:'2026-11-29T07:00:00Z',queued:2,deadLetter:0,criticalOpen:0}]});
      expect((await workspaceHistory('b',dir)).samples[0].queued).toBe(99);
      expect((await workspaceHistory('missing',dir)).samples).toEqual([]);
    } finally { await rm(dir,{recursive:true,force:true}); }
  });
});
