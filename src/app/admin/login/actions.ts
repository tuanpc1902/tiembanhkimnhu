'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ActionState } from '@/lib/admin/action-helpers';
import { str } from '@/lib/admin/form';
import { attemptLogin } from '@/lib/auth/login';
import { SESSION_COOKIE, deleteSession } from '@/lib/auth/session';

export async function loginAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const h = await headers();
  // Rate limiting is keyed on this IP. It is only trustworthy behind the shipped Caddy, which overwrites any
  // client-supplied X-Forwarded-For; see DEPLOY.md before putting another proxy in front.
  const ip = h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
  const result = await attemptLogin({ email: str(fd, 'email'), password: String(fd.get('password') ?? ''), ip });
  if (!result.ok) {
    return { error: result.reason === 'limited' ? 'Quá nhiều lần thử. Vui lòng thử lại sau 15 phút.' : 'Email hoặc mật khẩu không đúng.' };
  }
  (await cookies()).set(SESSION_COOKIE, result.token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(result.expiresAt),
  });
  redirect('/admin');
}

export async function logoutAction(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) deleteSession(token);
  store.delete(SESSION_COOKIE);
  redirect('/admin/login');
}
