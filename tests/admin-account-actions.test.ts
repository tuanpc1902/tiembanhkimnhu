import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { createSession, validateSession, SESSION_COOKIE } from '@/lib/auth/session';
import { ensureAdmin, findAdminByEmail } from '@/lib/auth/users';
import { resetAccountLimiter } from '@/lib/auth/account';

let userId: number;
let currentToken: string;
const deleted: string[] = [];

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (n: string) => (n === SESSION_COOKIE ? { name: n, value: currentToken } : undefined),
    delete: (n: string) => deleted.push(n),
    set: () => {},
  }),
  headers: async () => new Headers(),
}));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock('@/lib/auth/guard', () => ({ requireAdmin: async () => ({ userId, email: 'owner@example.com' }) }));

import { changeEmailAction, changePasswordAction, logoutAllAction } from '@/app/admin/(panel)/account/actions';

const form = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

beforeEach(async () => {
  resetDbForTests();
  resetAccountLimiter();
  deleted.length = 0;
  await ensureAdmin('owner@example.com', 'first-password-1');
  userId = findAdminByEmail('owner@example.com')!.id;
  currentToken = createSession(userId).token;
});

describe('account actions', () => {
  it('changes the sign-in email after checking the password and keeps the session', async () => {
    const r = await changeEmailAction(undefined, form({ current: 'first-password-1', email: 'New@Example.com' }));
    expect(r).toMatchObject({ ok: true });
    expect(r?.message).toContain('new@example.com');
    expect(findAdminByEmail('new@example.com')?.id).toBe(userId);
    expect(validateSession(currentToken)).not.toBeNull();
  });

  it('answers a wrong password or a bad email with an error and changes nothing', async () => {
    expect(await changeEmailAction(undefined, form({ current: 'nope', email: 'x@example.com' }))).toHaveProperty('error');
    expect(await changeEmailAction(undefined, form({ current: 'first-password-1', email: 'not-an-email' }))).toHaveProperty('error');
    expect(findAdminByEmail('owner@example.com')?.id).toBe(userId);
  });

  it('changes the password and keeps only this browser signed in', async () => {
    const other = createSession(userId).token;
    const r = await changePasswordAction(undefined, form({ current: 'first-password-1', next: 'second-password-2', confirm: 'second-password-2' }));
    expect(r).toMatchObject({ ok: true });
    expect(validateSession(currentToken)).not.toBeNull();
    expect(validateSession(other)).toBeNull();
  });

  it('returns Vietnamese errors for a mismatch, a wrong current password and a short password', async () => {
    expect(await changePasswordAction(undefined, form({ current: 'first-password-1', next: 'second-password-2', confirm: 'different-pass-3' }))).toHaveProperty('error');
    expect(await changePasswordAction(undefined, form({ current: 'wrong', next: 'second-password-2', confirm: 'second-password-2' }))).toHaveProperty('error');
    expect(await changePasswordAction(undefined, form({ current: 'first-password-1', next: 'short', confirm: 'short' }))).toHaveProperty('error');
  });

  it('logout-everywhere signs out every session, clears the cookie and goes to the login page', async () => {
    const other = createSession(userId).token;
    await expect(logoutAllAction()).rejects.toThrow('NEXT_REDIRECT:/admin/login');
    expect(validateSession(currentToken)).toBeNull();
    expect(validateSession(other)).toBeNull();
    expect(deleted).toContain(SESSION_COOKIE);
  });
});
