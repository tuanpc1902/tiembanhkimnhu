import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { adminUsers } from '@/db/schema';
import { hashPassword } from './password';
import { revokeSessions } from './session';

export function findAdminByEmail(email: string) {
  return getDb().select().from(adminUsers).where(eq(adminUsers.email, email.trim().toLowerCase())).get();
}

export async function ensureAdmin(email: string, password: string): Promise<{ created: boolean }> {
  if (password.length < 10) throw new Error('ADMIN_PASSWORD must be at least 10 characters.');
  const normalized = email.trim().toLowerCase();
  const passwordHash = await hashPassword(password);
  const db = getDb();
  const existing = findAdminByEmail(normalized);
  if (existing) {
    db.update(adminUsers).set({ passwordHash }).where(eq(adminUsers.id, existing.id)).run();
    revokeSessions(existing.id); // a password reset must sign out whoever held the old password
    return { created: false };
  }
  db.insert(adminUsers).values({ email: normalized, passwordHash }).run();
  return { created: true };
}
