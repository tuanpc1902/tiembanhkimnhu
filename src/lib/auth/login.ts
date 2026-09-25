import { createRateLimiter } from './rate-limit';
import { hashPassword, verifyPassword } from './password';
import { getConfig } from '@/lib/config';
import { createSession } from './session';
import { findAdminByEmail } from './users';
import { findCustomerByEmail } from '@/lib/customer/accounts';
import { createCustomerSession } from '@/lib/customer/session';

const WINDOW = 15 * 60 * 1000;
let perAccount = createRateLimiter({ max: 5, windowMs: WINDOW });
let perIp = createRateLimiter({ max: getConfig().loginMaxPerIp, windowMs: WINDOW });
let dummyHash: string | undefined;

export type LoginResult =
  | { ok: true; token: string; expiresAt: number }
  | { ok: false; reason: 'invalid' | 'limited' };

export function resetLoginLimiters(): void {
  perAccount = createRateLimiter({ max: 5, windowMs: WINDOW });
  perIp = createRateLimiter({ max: getConfig().loginMaxPerIp, windowMs: WINDOW });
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

export type SignInResult =
  | { ok: true; kind: 'admin' | 'customer'; token: string; expiresAt: number }
  | { ok: false; reason: 'invalid' | 'limited' };

/**
 * One sign-in form for everybody: an address that belongs to the admin signs in as the admin (the caller then sends them
 * to /admin), any other address is looked up among the shoppers. Failures are one generic answer, the same amount of
 * hashing work is done for unknown addresses, and the same rate limits as the admin login apply.
 */
export async function attemptSignIn(input: { email: string; password: string; ip: string }): Promise<SignInResult> {
  const email = input.email.trim().toLowerCase();
  const accountKey = `${input.ip}|${email}`;
  if (!perIp.attempt(input.ip) || !perAccount.attempt(accountKey)) return { ok: false, reason: 'limited' };

  const admin = findAdminByEmail(email);
  const customer = admin ? undefined : findCustomerByEmail(email);
  dummyHash ??= await hashPassword('dummy-password-for-timing');
  const valid = await verifyPassword(input.password, admin?.passwordHash ?? customer?.passwordHash ?? dummyHash);
  if (!valid || (!admin && !customer)) return { ok: false, reason: 'invalid' };

  perAccount.reset(accountKey);
  return admin
    ? { ok: true, kind: 'admin', ...createSession(admin.id) }
    : { ok: true, kind: 'customer', ...createCustomerSession(customer!.id) };
}
