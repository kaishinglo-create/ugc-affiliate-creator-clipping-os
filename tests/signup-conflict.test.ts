import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildServer } from '../src/index.js';
import { prisma } from '../lib/db.js';

describe('concurrent registration', () => {
  const id = randomUUID();
  const email = 'signup-race-'+id+'@example.com';
  const slugs = ['race-a-'+id, 'race-b-'+id];
  let app: Awaited<ReturnType<typeof buildServer>>;
  beforeAll(async () => { app = await buildServer(); });
  afterAll(async () => {
    await prisma.workspace.deleteMany({where:{slug:{in:slugs}}});
    await prisma.user.deleteMany({where:{email}});
    await app.close();
    await prisma.$disconnect();
  });
  it('allows one signup and returns 409 for the other', async () => {
    const responses = await Promise.all(slugs.map(workspaceSlug => app.inject({
      method:'POST', url:'/api/auth/signup',
      payload:{email,password:'password123456',workspaceName:'Race test',workspaceSlug}
    })));
    expect(responses.map(r=>r.statusCode).sort()).toEqual([201,409]);
    expect(responses.find(r=>r.statusCode===409)?.json().error).toBe('EMAIL_ALREADY_REGISTERED');
    expect(await prisma.user.count({where:{email}})).toBe(1);
    expect(await prisma.workspace.count({where:{slug:{in:slugs}}})).toBe(1);
  });
});
