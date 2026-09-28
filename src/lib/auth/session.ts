import crypto from 'node:crypto';
import { and, eq, ne } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { adminUsers, sessions } from '@/db/schema';
import { getConfig } from '@/lib/config';

export const SESSION_COOKIE = 'kn_admin';

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export function createSession(userId: number, now = Date.now()): { token: string; expiresAt: number } {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = now + getConfig().sessionDays * 24 * 60 * 60 * 1000;
  getDb().insert(sessions).values({ id: hashToken(token), userId, expiresAt }).run();
  return { token, expiresAt };
}

export function validateSession(token: string | undefined, now = Date.now()): { userId: number; email: string } | null {
  if (!token) return null;
  const db = getDb();
  const id = hashToken(token);
  const row = db
    .select({ userId: sessions.userId, email: adminUsers.email, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(adminUsers, eq(adminUsers.id, sessions.userId))
    .where(eq(sessions.id, id))
    .get();
  if (!row) return null;
  if (row.expiresAt <= now) {
    db.delete(sessions).where(eq(sessions.id, id)).run();
    return null;
  }
  return { userId: row.userId, email: row.email };
}

export function deleteSession(token: string): void {
  getDb().delete(sessions).where(eq(sessions.id, hashToken(token))).run();
}

/** Signs the user out everywhere, optionally keeping the session identified by exceptToken. */
export function revokeSessions(userId: number, exceptToken?: string): void {
  const db = getDb();
  if (exceptToken) {
    db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, hashToken(exceptToken)))).run();
  } else {
    db.delete(sessions).where(eq(sessions.userId, userId)).run();
  }
}
