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
