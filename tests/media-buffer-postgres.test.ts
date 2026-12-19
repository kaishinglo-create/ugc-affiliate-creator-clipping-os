import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { prisma } from '../lib/db.js';

// Roll back all fixtures and quota changes, including on assertion failure.
// Exercise the real runtime role through the authorized reservation RPC only.
describe('media reservation PostgreSQL ledger', () => {
  it('enforces global capacity, workspace context and idempotency', async () => {
    const rollback = new Error('test rollback');
    await expect(prisma.$transaction(async tx => {
      const a = randomUUID(), b = randomUUID();
      await tx.workspace.createMany({data:[{id:a,name:a,slug:a},{id:b,name:b,slug:b}]});
      expect(await tx.$executeRaw`UPDATE public."MediaBufferQuota" SET "reservedBytes" = 760000000 WHERE id = 'global'`).toBe(0);
      const reserve = async (ws: string, key: string, bytes: number) => {
        await tx.$queryRaw`SELECT set_config('app.current_workspace_id', ${ws}, true)`;
        return tx.$queryRaw<{reservationId:string;reservedBytes:number}[]>`
          SELECT * FROM public.reserve_media_buffer(${ws}::text,${key}::text,${bytes}::integer)`;
      };
      const first = await reserve(a,'same',1);
      expect(first).toHaveLength(1);
      expect(await reserve(a,'same',1)).toEqual(first);
      await tx.$queryRaw`SELECT set_config('app.current_workspace_id', ${b}, true)`;
      expect(await tx.mediaReservation.findMany({where:{workspaceId:a}})).toEqual([]);
      // Fill remaining capacity through the RPC, even if prior tests reserved bytes.
      let chunk = 40000000;
      let attempt = 0;
      while (chunk >= 1) {
        if (++attempt > 100) throw new Error('QUOTA_FIXTURE_BOUND_EXCEEDED');
        await tx.$executeRawUnsafe('SAVEPOINT fill_quota');
        try {
          await reserve(b, `fill-${attempt}`, chunk);
        } catch (error) {
          await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT fill_quota');
          if (!String(error).includes('MEDIA_BUFFER_FULL')) throw error;
          chunk = Math.floor(chunk / 2);
        }
        await tx.$executeRawUnsafe('RELEASE SAVEPOINT fill_quota');
      }
      // Savepoints allow expected SQL failures without aborting the test transaction.
      await tx.$executeRawUnsafe('SAVEPOINT quota_test');
      await expect(reserve(b,'other',1)).rejects.toThrow('MEDIA_BUFFER_FULL');
      await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT quota_test');
      await tx.$executeRawUnsafe('SAVEPOINT context_test');
      await expect(tx.$queryRaw`SELECT * FROM public.reserve_media_buffer(${a}::text,'foreign',1)`).rejects.toThrow('MEDIA_RESERVATION_INVALID');
      await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT context_test');
      throw rollback;
    }, {timeout:30000})).rejects.toBe(rollback);
  });
});
