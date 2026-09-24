import { createRateLimiter } from './rate-limit';
import { hashPassword, verifyPassword } from './password';
import { createSession } from './session';
import { findAdminByEmail } from './users';

const WINDOW = 15 * 60 * 1000;
let perAccount = createRateLimiter({ max: 5, windowMs: WINDOW });
let perIp = createRateLimiter({ max: 30, windowMs: WINDOW });
let dummyHash: string | undefined;

export type LoginResult =
  | { ok: true; token: string; expiresAt: number }
  | { ok: false; reason: 'invalid' | 'limited' };

export function resetLoginLimiters(): void {
  perAccount = createRateLimiter({ max: 5, windowMs: WINDOW });
  perIp = createRateLimiter({ max: 30, windowMs: WINDOW });
}

export async function attemptLogin(input: { email: string; password: string; ip: string }): Promise<LoginResult> {
  const email = input.email.trim().toLowerCase();
  const accountKey = `${input.ip}|${email}`;
  if (!perIp.attempt(input.ip) || !perAccount.attempt(accountKey)) return { ok: false, reason: 'limited' };

  const user = findAdminByEmail(email);
  dummyHash ??= await hashPassword('dummy-password-for-timing');
  const valid = await verifyPassword(input.password, user?.passwordHash ?? dummyHash);
  if (!user || !valid) return { ok: false, reason: 'invalid' };

  perAccount.reset(accountKey);
  return { ok: true, ...createSession(user.id) };
}
