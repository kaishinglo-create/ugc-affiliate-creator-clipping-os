import { randomBytes, createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { prisma } from './db.js';

const SESSION_COOKIE = 'ugc_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const BCRYPT_ROUNDS = 12;

function requireSecret() {
  const secret = process.env.SESSION_JWT_SECRET?.trim();
  if (!secret || secret.length < 32) throw new Error('SESSION_JWT_SECRET_NOT_CONFIGURED');
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function isSessionStoreUnavailable(err: unknown): boolean {
  const anyErr = err as { code?: unknown; message?: unknown; name?: unknown } | null;
  const code = typeof anyErr?.code === 'string' ? anyErr.code : '';
  const msg = typeof anyErr?.message === 'string' ? anyErr.message : '';
  const name = typeof anyErr?.name === 'string' ? anyErr.name : '';
  // Prisma pool/connection/timeout failures - do not retry blindly, do not leak details.
  if (['P1001', 'P1002', 'P1008', 'P1017', 'P2024'].includes(code)) return true;
  if (name.includes('PrismaClientInitializationError') || name.includes('PrismaClientKnownRequestError') || name.includes('PrismaClientUnknownRequestError') || name.includes('PrismaClientRustPanicError')) {
    return /timed?\s*out|ETIMEDOUT|ECONNREFUSED|ECONNRESET|connection|pool/i.test(msg) || code.startsWith('P10') || code === 'P2024';
  }
  return /ETIMEDOUT|ECONNREFUSED|ECONNRESET/i.test(msg);
}

export async function createSession(userId: string) {
  const rawToken = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  let session: { id: string };
  try {
    session = await prisma.session.create({ data: { userId, tokenHash: hashToken(rawToken), expiresAt } });
  } catch (err) {
    if (isSessionStoreUnavailable(err)) {
      const e = new Error('SESSION_STORE_UNAVAILABLE');
      (e as any).statusCode = 503;
      (e as any).cause = err;
      throw e;
    }
    throw err;
  }
  const jwt = await new SignJWT({ sid: session.id, tok: rawToken })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(requireSecret());
  return { jwt, expiresAt };
}

export async function verifySession(jwt: string | null) {
  if (!jwt) return null;
  let payload: any;
  try {
    ({ payload } = await jwtVerify(jwt, requireSecret()));
  } catch {
    return null;
  }
  const sessionId = payload.sid;
  const rawToken = payload.tok;
  const userId = payload.sub;
  if (typeof sessionId !== 'string' || typeof rawToken !== 'string' || typeof userId !== 'string') return null;
  const session = await prisma.session.findUnique({ where: { id: sessionId } });
  if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) return null;
  if (session.tokenHash !== hashToken(rawToken)) return null;
  if (session.userId !== userId) return null;
  return { userId, sessionId };
}


export async function revokeSession(sessionId: string) {
  await prisma.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
}

export function sessionCookieHeader(jwt: string, expiresAt: Date) {
  const secure = process.env.APP_ENV === 'production' || process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${jwt}; Path=/; HttpOnly; SameSite=Lax; Expires=${expiresAt.toUTCString()}${secure}`;
}

export function readSessionCookie(req: any) {
  const header = req.headers?.cookie;
  if (!header) return null;
  const match = String(header).split(';').map((p: string) => p.trim()).find((p: string) => p.startsWith(`${SESSION_COOKIE}=`));
  return match ? match.slice(SESSION_COOKIE.length + 1) : null;
}

export async function resolveMembership(userId: string, workspaceId: string) {
  return prisma.membership.findUnique({ where: { userId_workspaceId: { userId, workspaceId } } });
}


/** Reset tokens are enabled explicitly, never by default. */
export async function generateResetToken(userId: string): Promise<string> {
  if (process.env.RESET_PASSWORD_ENABLED !== 'true') throw new Error('PASSWORD_RESET_NOT_CONFIGURED');
  const rawToken = randomBytes(32).toString('hex');
  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      used: false,
    },
  });
  return rawToken;
}

/** Consume a single-use token and replace the password atomically.
 * The conditional update rejects concurrent token consumption. All existing
 * sessions and outstanding reset tokens are invalidated with the password change.
 */
export async function resetPasswordWithToken(token: string, password: string): Promise<boolean> {
  if (process.env.RESET_PASSWORD_ENABLED !== 'true') throw new Error('PASSWORD_RESET_NOT_CONFIGURED');
  if (!/^[a-f0-9]{64}$/.test(token) || password.length < 10 || password.length > 200) return false;
  const passwordHash = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    const record = await tx.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!record || record.used || record.expiresAt.getTime() <= Date.now()) return false;
    const consumed = await tx.passwordResetToken.updateMany({
      where: { id: record.id, used: false, expiresAt: { gt: new Date() } },
      data: { used: true },
    });
    if (consumed.count !== 1) return false;
    await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
    await tx.session.deleteMany({ where: { userId: record.userId } });
    await tx.passwordResetToken.updateMany({ where: { userId: record.userId, used: false }, data: { used: true } });
    return true;
  });
}
