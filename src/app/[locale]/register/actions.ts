'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ActionState } from '@/lib/admin/action-helpers';
import { safeNext } from '@/lib/auth/redirect';
import { clientIp } from '@/lib/client-ip';
import { registerCustomer } from '@/lib/customer/accounts';
import { setCustomerCookie } from '@/lib/customer/current';
import { createCustomerSession } from '@/lib/customer/session';
import { ValidationError } from '@/lib/content/translations';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { str } from '@/lib/request-input';

const CODES = new Set(['name', 'email', 'phone', 'password', 'email_taken', 'limited']);

/** Creates a shopper account, signs it in and continues to where the visitor was going. */
export async function registerAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const rawLocale = str(fd, 'locale');
  const locale = isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE;
  const t = makeT(locale);
  let id: number;
  try {
    id = await registerCustomer(
      { email: str(fd, 'email'), name: str(fd, 'name'), phone: str(fd, 'phone'), password: String(fd.get('password') ?? '') },
      Date.now(),
      clientIp(await headers()),
    );
  } catch (e) {
    if (e instanceof ValidationError && e.code && CODES.has(e.code)) return { error: t(`auth.error.${e.code}`) };
    throw e;
  }
  const session = createCustomerSession(id);
  await setCustomerCookie(session.token, session.expiresAt);
  redirect(safeNext(str(fd, 'next'), `/${locale}/account`));
}
