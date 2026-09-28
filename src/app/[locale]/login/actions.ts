'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ActionState } from '@/lib/admin/action-helpers';
import { attemptSignIn } from '@/lib/auth/login';
import { safeNext } from '@/lib/auth/redirect';
import { SESSION_COOKIE } from '@/lib/auth/session';
import { clientIp } from '@/lib/client-ip';
import { setCustomerCookie } from '@/lib/customer/current';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { str } from '@/lib/request-input';

/**
 * The one sign-in form. The admin's address signs in as the admin and goes to /admin; any other address is a shopper
 * and goes back to where they were (or to their account). Failures are one generic message.
 */
export async function signInAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const rawLocale = str(fd, 'locale');
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const t = makeT(locale);
  const result = await attemptSignIn({
    email: str(fd, 'email'),
    password: String(fd.get('password') ?? ''),
    ip: clientIp(await headers()),
  });
  if (!result.ok) return { error: t(result.reason === 'limited' ? 'auth.error.limited' : 'auth.error.invalid') };

  if (result.kind === 'admin') {
    (await cookies()).set(SESSION_COOKIE, result.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      expires: new Date(result.expiresAt),
    });
    redirect('/admin');
  }
  await setCustomerCookie(result.token, result.expiresAt);
  redirect(safeNext(str(fd, 'next'), `/${locale}/account`));
}
