import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n/locales';
import { absoluteUrl } from '@/lib/share';
import { localePath } from '@/lib/site';

/** Canonical URL of this language's page plus hreflang links to every language (and x-default = Vietnamese). */
export function alternatesFor(siteUrl: string, locale: Locale, path: string) {
  const at = (l: Locale) => absoluteUrl(siteUrl, localePath(l, path));
  return {
    canonical: at(locale),
    languages: { ...Object.fromEntries(LOCALES.map((l) => [l, at(l)])), 'x-default': at(DEFAULT_LOCALE) } as Record<string, string>,
  };
}

type ShopDetails = { phone: string; email: string; address: string; facebook: string; facebookBao: string; tiktok: string; zalo: string; heroImage: string; logo?: string };

/** schema.org Bakery description for the home page; fields the owner has not filled in are left out. */
export function localBusinessJsonLd(siteUrl: string, locale: Locale, name: string, s: ShopDetails) {
  const sameAs = [s.facebook, s.facebookBao, s.tiktok].filter(Boolean);
  return {
    '@context': 'https://schema.org',
    '@type': 'Bakery',
    name,
    url: absoluteUrl(siteUrl, localePath(locale)),
    ...(s.logo ? { logo: absoluteUrl(siteUrl, `/uploads/${s.logo}`) } : {}),
    ...(s.heroImage ? { image: absoluteUrl(siteUrl, `/uploads/${s.heroImage}`) } : {}),
    ...(s.phone ? { telephone: s.phone } : {}),
    ...(s.email ? { email: s.email } : {}),
    ...(s.address ? { address: { '@type': 'PostalAddress', streetAddress: s.address, addressCountry: 'VN' } } : {}),
    ...(sameAs.length ? { sameAs } : {}),
  };
}
