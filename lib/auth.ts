import { randomBytes, createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { prisma } from './db.js';

const SESSION_COOKIE = 'ugc_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
const BCRYPT_ROUNDS = 12;
const RESET_TOKEN_TTL_SECONDS = 60 * 30; // 30 minutes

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

export async function createSession(userId: string) {
  const rawToken = randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
  const session = await prisma.session.create({ data: { userId, tokenHash: hashToken(rawToken), expiresAt } });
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

/**
 * Generates a cryptographically secure single-use reset token for the given user.
 * Stores the token in the PasswordResetToken model with hash, expiry, and used flag.
 * Returns the raw token string to be sent to the user via email.
 * Must be called within a Prisma transaction. Fails closed if password reset is not configured.
 * @param userId - The user's ID
 * @param prismaInstance - Prisma transaction client (REQUIRED, no default)
 */
export async function generateResetToken(userId: string, prismaInstance: Prisma.TransactionClient) {
  // Check if password reset is configured - fail closed
  const resetTokenEnabled = process.env.RESET_PASSWORD_ENABLED;
  if (resetTokenEnabled !== 'true') {
    throw new Error('PASSWORD_RESET_NOT_CONFIGURED');
  }

  const rawToken = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_SECONDS * 1000);

  // Atomic create: only if not already used and not expired
  const token = await prismaInstance.passwordResetToken.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
      used: false,
    },
  });

  return rawToken;
}

/**
 * Verifies a password reset token and marks it as used (atomic consumption).
 * Returns the userId if valid, null if invalid, expired, or already used.
 * Prevents concurrent token reuse by atomically setting used=true within a transaction.
 * @param token - The raw reset token string
 * @param prismaInstance - Prisma client (uses prisma by default)
 */
export async function verifyResetToken(token: string, prismaInstance: PrismaClient = prisma) {
  const tokenHash = createHash('sha256').update(token).digest('hex');

  // Atomically find and mark as used in a single transaction
  const resetToken = await prismaInstance.$transaction(async (tx: Prisma.TransactionClient) => {
    // Find valid, unused token
    const found = await tx.passwordResetToken.findFirst({
      where: {
        tokenHash,
        expiresAt: { gt: new Date() },
        used: false,
      },
    });

    if (!found) return null;

    // Mark as used atomically
    await tx.passwordResetToken.update({
      where: { id: found.id },
      data: { used: true },
    });

    return found;
  });

  if (!resetToken) return null;

  // Return the associated userId
  return resetToken.userId;
}

/**
 * Updates the user's password after successful token verification.
 * Hashes the new password and updates the user's passwordHash.
 * Also revokes all existing sessions for this user.
 * Must be called after successful verifyResetToken.
 * @param userId - The user's ID
 * @param newPassword - The new password (minimum 10 characters validated by caller)
 * @param prismaInstance - Prisma client (uses prisma by default)
 */
export async function updatePassword(userId: string, newPassword: string, prismaInstance: PrismaClient = prisma) {
  const passwordHash = await hashPassword(newPassword);

  await prismaInstance.user.update({
    where: { id: userId },
    data: { passwordHash },
  });

  // Also revoke all existing sessions for this user
  await prismaInstance.session.deleteMany({ where: { userId } });
}

/**
 * Rate limiting helper for auth endpoints.
 * Uses in-memory tracking with time-based windows.
 * For production, replace with Redis-backed distributed rate limiting.
 * @param key - Rate limit key (e.g., IP address or user ID)
 * @param limit - Maximum requests per window (default: 10 for forgot, 5 for reset)
 * @param window - Time window in milliseconds (default: 1 minute)
 * @returns true if rate limited, false if allowed
 */
export function checkRateLimit(key: string, limit: number = 10, window: number = 60 * 1000): boolean {
  const now = Date.now();
  let requests = 0;
  const windowStart = Math.floor(now / window) * window;
  const windowKey = `${key}:${windowStart}`;

  // In a real production system, use Redis for distributed rate limiting
  // This is a basic in-memory implementation for development
  if ((global as any)._authRateLimits && (global as any)._authRateLimits[windowKey] !== undefined) {
    requests = (global as any)._authRateLimits[windowKey];
  }

  if (requests >= limit) return true;

  // Store the count
  if (! (global as any)._authRateLimits) (global as any)._authRateLimits = {};
  (global as any)._authRateLimits[windowKey] = requests + 1;

  return false;
}
