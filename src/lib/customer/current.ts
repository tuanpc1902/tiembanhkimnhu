import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { Locale } from '@/lib/i18n/locales';
import { CUSTOMER_COOKIE, validateCustomerSession, type CustomerSession } from './session';

/** The signed-in shopper for this request, or null. Never throws: pages use it to show "sign in" or "my account". */
export async function getCurrentCustomer(): Promise<CustomerSession | null> {
  return validateCustomerSession((await cookies()).get(CUSTOMER_COOKIE)?.value);
}

/** For pages and actions that need a shopper: sends everyone else to the sign-in page, remembering where they were going. */
export async function requireCustomer(locale: Locale, next?: string): Promise<CustomerSession> {
  const customer = await getCurrentCustomer();
  if (!customer) redirect(`/${locale}/login${next ? `?next=${encodeURIComponent(next)}` : ''}`);
  return customer;
}

export async function setCustomerCookie(token: string, expiresAt: number): Promise<void> {
  (await cookies()).set(CUSTOMER_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    expires: new Date(expiresAt),
  });
}

export async function clearCustomerCookie(): Promise<void> {
  (await cookies()).delete(CUSTOMER_COOKIE);
}
