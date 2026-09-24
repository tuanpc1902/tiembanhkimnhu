import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { adminUsers } from '@/db/schema';
import { ValidationError } from '@/lib/content/translations';
import { hashPassword, verifyPassword } from './password';
import { createRateLimiter } from './rate-limit';
import { revokeSessions } from './session';

const WINDOW = 15 * 60 * 1000;
let limiter = createRateLimiter({ max: 5, windowMs: WINDOW });

export function resetAccountLimiter(): void {
  limiter = createRateLimiter({ max: 5, windowMs: WINDOW });
}

/**
 * Changes the admin's password. Every other session is signed out (the one identified by `keepToken` stays),
 * and wrong current passwords are rate-limited so a stolen session cannot be used to guess it.
 */
export async function changePassword(input: { userId: number; current: string; next: string; keepToken?: string }): Promise<void> {
  // Cheap checks on the new password come first: typos there must not use up attempts meant to stop guessing.
  if (input.next.length < 10) throw new ValidationError('Mật khẩu mới cần ít nhất 10 ký tự.');
  if (input.next === input.current) throw new ValidationError('Mật khẩu mới phải khác mật khẩu hiện tại.');

  const key = String(input.userId);
  if (!limiter.attempt(key)) throw new ValidationError('Quá nhiều lần thử. Vui lòng thử lại sau 15 phút.');

  const db = getDb();
  const user = db.select().from(adminUsers).where(eq(adminUsers.id, input.userId)).get();
  if (!user) throw new ValidationError('Tài khoản không tồn tại.');
  if (!(await verifyPassword(input.current, user.passwordHash))) throw new ValidationError('Mật khẩu hiện tại không đúng.');

  db.update(adminUsers).set({ passwordHash: await hashPassword(input.next) }).where(eq(adminUsers.id, user.id)).run();
  revokeSessions(user.id, input.keepToken);
  limiter.reset(key);
}
