'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import type { ActionState } from '@/lib/admin/action-helpers';
import { changeCustomerPassword, deleteCustomer, updateCustomerProfile } from '@/lib/customer/accounts';
import { clearCustomerCookie, getCurrentCustomer, requireCustomer } from '@/lib/customer/current';
import { toggleFavourite } from '@/lib/customer/favourites';
import { CUSTOMER_COOKIE, deleteCustomerSession } from '@/lib/customer/session';
import { ValidationError } from '@/lib/content/translations';
import { DEFAULT_LOCALE, isLocale, type Locale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { cancelOwnOrder } from '@/lib/orders';
import { str } from '@/lib/request-input';

const localeOf = (fd: FormData): Locale => {
  const raw = str(fd, 'locale');
  return isLocale(raw) ? raw : DEFAULT_LOCALE;
};

/** Translates a validation failure into the visitor's language; anything unexpected is rethrown. */
function failure(e: unknown, locale: Locale): ActionState {
  if (e instanceof ValidationError) {
    const t = makeT(locale);
    const key = `auth.error.${e.code ?? 'generic'}`;
    return { error: t(key) === key ? t('auth.error.generic') : t(key) };
  }
  throw e;
}

export async function saveProfileAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const locale = localeOf(fd);
  const customer = await requireCustomer(locale);
  try {
    updateCustomerProfile(customer.customerId, { name: str(fd, 'name'), phone: str(fd, 'phone'), address: str(fd, 'address') });
  } catch (e) {
    return failure(e, locale);
  }
  revalidatePath(`/${locale}`, 'layout');
  return { ok: true, message: makeT(locale)('account.saved') };
}

export async function changePasswordAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const locale = localeOf(fd);
  const customer = await requireCustomer(locale);
  try {
    await changeCustomerPassword({
      customerId: customer.customerId,
      current: String(fd.get('current') ?? ''),
      next: String(fd.get('next') ?? ''),
      keepToken: (await cookies()).get(CUSTOMER_COOKIE)?.value,
    });
  } catch (e) {
    return failure(e, locale);
  }
  return { ok: true, message: makeT(locale)('account.passwordChanged') };
}

export async function signOutAction(fd: FormData): Promise<void> {
  const locale = localeOf(fd);
  const token = (await cookies()).get(CUSTOMER_COOKIE)?.value;
  if (token) deleteCustomerSession(token);
  await clearCustomerCookie();
  redirect(`/${locale}`);
}

export async function deleteAccountAction(fd: FormData): Promise<void> {
  const locale = localeOf(fd);
  const customer = await requireCustomer(locale);
  deleteCustomer(customer.customerId);
  await clearCustomerCookie();
  redirect(`/${locale}`);
}

/** Heart button on an item page. Returns the new state, or null when nobody is signed in (the button then links to sign-in). */
export async function toggleFavouriteAction(menuItemId: number): Promise<boolean | null> {
  const customer = await getCurrentCustomer();
  if (!customer || !Number.isInteger(menuItemId) || menuItemId <= 0) return null;
  try {
    return toggleFavourite(customer.customerId, menuItemId);
  } catch {
    return null;
  }
}

/** "Cancel order" on the order history: only the customer's own orders, and only while the shop has not confirmed them. */
export async function cancelOrderAction(fd: FormData): Promise<void> {
  const locale = localeOf(fd);
  const customer = await requireCustomer(locale, `/${locale}/account/orders`);
  try {
    cancelOwnOrder(Number(str(fd, 'orderId')), customer.customerId);
  } catch (e) {
    if (!(e instanceof ValidationError)) throw e; // already handled by the shop, or not theirs: the list below shows the truth
  }
  revalidatePath(`/${locale}/account/orders`);
}
