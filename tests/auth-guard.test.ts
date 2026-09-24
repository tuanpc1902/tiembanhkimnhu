import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ensureAdmin, findAdminByEmail } from '@/lib/auth/users';
import { createSession, SESSION_COOKIE } from '@/lib/auth/session';

let cookieValue: string | undefined;

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (name === SESSION_COOKIE && cookieValue ? { name, value: cookieValue } : undefined),
  }),
}));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

import { requireAdmin, getAdmin } from '@/lib/auth/guard';

describe('requireAdmin', () => {
  beforeEach(async () => {
    resetDbForTests();
    cookieValue = undefined;
    await ensureAdmin('owner@example.com', 'a-long-password-1');
  });

  it('redirects to the login page without a session cookie', async () => {
    await expect(requireAdmin()).rejects.toThrow('NEXT_REDIRECT:/admin/login');
    expect(await getAdmin()).toBeNull();
  });

  it('redirects with an invalid cookie', async () => {
    cookieValue = 'garbage';
    await expect(requireAdmin()).rejects.toThrow('NEXT_REDIRECT:/admin/login');
  });

  it('returns the admin with a valid session', async () => {
    const user = findAdminByEmail('owner@example.com')!;
    cookieValue = createSession(user.id).token;
    await expect(requireAdmin()).resolves.toEqual({ userId: user.id, email: 'owner@example.com' });
  });
});
