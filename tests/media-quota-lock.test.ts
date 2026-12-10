import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { prisma, withWorkspaceTransaction } from '../lib/db.js';

// Exercises the shared row lock with rollback-only transactions. Run only in test databases.
describe('media quota concurrent transactions', () => {
  it('blocks a competing transaction while the global quota row is locked', async () => {
    if (process.env.NODE_ENV !== 'test') throw new Error('TEST_DATABASE_REQUIRED');
    const rollback = new Error('rollback fixture');
    let ready!: () => void;
    let release!: () => void;
    const locked = new Promise<void>(resolve => { ready = resolve; });
    const finish = new Promise<void>(resolve => { release = resolve; });
    const first = prisma.$transaction(async tx => {
      await tx.$executeRaw`UPDATE public."MediaBufferQuota" SET "reservedBytes" = 800000000 WHERE id = 'global'`;
      ready();
      await finish;
      throw rollback;
    }, {timeout:30000}).catch(error => error);
    try {
      await Promise.race([locked, first.then(error => { throw error; })]);
      const ws = randomUUID();
      const second = withWorkspaceTransaction(ws, async tx => {
        await tx.workspace.create({data:{id:ws,name:ws,slug:ws}});
        await tx.$executeRaw`SET LOCAL lock_timeout = '500ms'`;
        return tx.$queryRaw`SELECT * FROM public.reserve_media_buffer(${ws}::text,'competing-job',1::integer)`;
      });
      await expect(second).rejects.toThrow(/lock timeout/i);
    } finally {
      release();
      expect(await first).toBe(rollback);
    }
  });
});
