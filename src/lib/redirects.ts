import { DEFAULT_LOCALE, isLocale, type Locale } from '@/lib/i18n/locales';
import { LEGACY_PAGES, LEGACY_POST_SLUGS } from './legacy-urls';

export function pickLocale(acceptLanguage: string | null | undefined): Locale {
  for (const part of (acceptLanguage ?? '').split(',')) {
    const lang = part.split(';')[0].trim().toLowerCase().slice(0, 2);
    if (lang === 'vi' || lang === 'en') return lang;
  }
  return DEFAULT_LOCALE;
}

// Old WordPress/WooCommerce URLs. Reconcile with the real sitemap in Task 14.
export const LEGACY_RULES: Array<{ test: RegExp; to: string }> = [
  { test: /^\/banh-kem(\/|$)/, to: '/vi/menu#banh-kem' },
  { test: /^\/banh-trung-thu(\/|$)/, to: '/vi/menu#banh-trung-thu' },
  { test: /^\/banh-bao-si(\/|$)/, to: '/vi/wholesale' },
  { test: /^\/gioi-thieu(\/|$)/, to: '/vi/about' },
  { test: /^\/teabreak(\/|$)/, to: '/vi/teabreak' },
  { test: /^\/lien-he(\/|$)/, to: '/vi/contact' },
  { test: /^\/(cua-hang-banh|cua-hang|shop|san-pham|product|product-category|danh-muc-san-pham)(\/|$)/, to: '/vi/menu' },
  { test: /^\/(tin-tuc|blog)(\/|$)/, to: '/vi/news' },
  // Archives and system URLs found in the old sitemaps
  { test: /^\/product-tag(\/|$)/, to: '/vi/menu' },
  { test: /^\/(tag|category|author)(\/|$)/, to: '/vi/news' },
  { test: /^\/\d{4}(\/\d{2})?(\/|$)/, to: '/vi/news' },
  { test: /^\/blocks(\/|$)/, to: '/vi' },
];

export function legacyRedirect(pathname: string): string | null {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  // Exact tables first: old page/post slugs share prefixes, so regexes alone cannot tell them apart.
  const slug = p.slice(1);
  if (slug && !slug.includes('/')) {
    if (Object.hasOwn(LEGACY_PAGES, slug)) return LEGACY_PAGES[slug];
    if (LEGACY_POST_SLUGS.has(slug)) return '/vi/news';
  }
  for (const rule of LEGACY_RULES) if (rule.test.test(p)) return rule.to;
  return null;
}

const PASS_THROUGH = /^\/(admin|uploads|_next|api)(\/|$)/;

export function routeRedirect(
  pathname: string,
  search: string,
  acceptLanguage: string | null | undefined,
): { status: 301 | 307; location: string } | null {
  if (PASS_THROUGH.test(pathname) || /\.[a-z0-9]+$/i.test(pathname)) return null;
  const legacy = legacyRedirect(pathname);
  if (legacy) return { status: 301, location: legacy };
  const first = pathname.split('/')[1] ?? '';
  if (isLocale(first)) return null;
  const locale = pickLocale(acceptLanguage);
  return { status: 307, location: `/${locale}${pathname === '/' ? '' : pathname}${search}` };
}
