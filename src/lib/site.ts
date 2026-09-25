import { PAGE_GROUP, type PageKey } from '@/lib/content/page-keys';
import type { Locale } from '@/lib/i18n/locales';

export const SHOP_NAME = 'Tiệm Bánh Kim Như';

export function localePath(locale: Locale, path = ''): string {
  const clean = path === '' || path === '/' ? '' : path.startsWith('/') ? path : `/${path}`;
  return `/${locale}${clean}`;
}

export function formatPrice(price: number, locale: Locale): string | null {
  if (price <= 0) return null;
  const n = new Intl.NumberFormat(locale === 'vi' ? 'vi-VN' : 'en-US').format(price);
  return locale === 'vi' ? `${n}₫` : `${n} VND`;
}

export function formatDate(ms: number, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'long', timeZone: 'Asia/Ho_Chi_Minh' }).format(ms);
}

/** Date and time in Vietnam time (the shop's clock), e.g. for admin lists of messages and scheduled posts. */
export function formatDateTime(ms: number, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(ms);
}

/** Public URL of a content page: the three main pages have their own routes, the rest live under /p/<key>. */
export function pageHref(locale: Locale, key: PageKey): string {
  return PAGE_GROUP[key] === 'main' ? localePath(locale, `/${key}`) : localePath(locale, `/p/${key}`);
}
