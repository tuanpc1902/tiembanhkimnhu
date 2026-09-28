import { DEFAULT_LOCALE, isLocale, type Locale } from '@/lib/i18n/locales';
import { LEGACY_PAGES, LEGACY_POST_SLUGS } from './legacy-urls';

// Old pages that now have a real equivalent (checked before the generated table, which maps most pages to the menu).
const PAGE_OVERRIDES: Record<string, string> = {
  'chinh-sach': '/vi/p/returns',
  'chinh-sach-bao-mat': '/vi/p/privacy',
  'chinh-sach-kiem-hang': '/vi/p/inspection',
  'dieu-khoan-va-dich-vu': '/vi/p/terms',
  'phuong-thuc-van-chuyen': '/vi/p/shipping',
  'phuong-thuc-thanh-toan': '/vi/p/payment',
  'chinh-sach-bao-mat-thanh-toan': '/vi/p/paymentsecurity',
  'tuyen-dung-viec-lam': '/vi/p/careers',
  'day-nghe-lam-banh': '/vi/p/classes',
  'ho-so-cong-bo': '/vi/p/announcements',
  'cung-cap-banh-cho-quan-ca-phe-nha-hang': '/vi/p/cafesupply',
  'chia-se-kien-thuc': '/vi/news',
};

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
    if (Object.hasOwn(PAGE_OVERRIDES, slug)) return PAGE_OVERRIDES[slug];
    if (Object.hasOwn(LEGACY_PAGES, slug)) return LEGACY_PAGES[slug];
    if (LEGACY_POST_SLUGS.has(slug)) return `/vi/news/${slug}`; // the news page falls back to the list for posts that were not imported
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
