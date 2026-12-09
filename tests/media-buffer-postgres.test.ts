import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { prisma } from '../lib/db.js';

// Roll back all fixtures and quota changes, including on assertion failure.
// CI migrates as the database owner; this tests the actual SQL under FORCE RLS,
// not the future separate production runtime role.
describe('media reservation PostgreSQL ledger', () => {
  it('enforces global capacity, workspace context and idempotency', async () => {
    const rollback = new Error('test rollback');
    await expect(prisma.$transaction(async tx => {
      const a = randomUUID(), b = randomUUID();
      await tx.workspace.createMany({data:[{id:a,name:a,slug:a},{id:b,name:b,slug:b}]});
      await tx.$executeRaw`UPDATE public."MediaBufferQuota" SET "reservedBytes" = 760000000 WHERE id = 'global'`;
      const reserve = async (ws: string, key: string, bytes: number) => {
        await tx.$queryRaw`SELECT set_config('app.current_workspace_id', ${ws}, true)`;
        return tx.$queryRaw<{reservationId:string;reservedBytes:number}[]>`
          SELECT * FROM public.reserve_media_buffer(${ws}::text,${key}::text,${bytes}::integer)`;
      };
      const first = await reserve(a,'same',40000000);
      expect(first).toHaveLength(1);
      expect(await reserve(a,'same',40000000)).toEqual(first);
      await tx.$queryRaw`SELECT set_config('app.current_workspace_id', ${b}, true)`;
      expect(await tx.mediaReservation.findMany({where:{workspaceId:a}})).toEqual([]);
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
