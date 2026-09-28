import type { Metadata } from 'next';
import { getConfig } from '@/lib/config';
import type { Locale } from '@/lib/i18n/locales';
import { alternatesFor } from './seo';

/** Adds the canonical URL and hreflang links of a public page to its metadata. */
export function withAlternates(locale: Locale, path: string, meta: Metadata = {}): Metadata {
  return { ...meta, alternates: alternatesFor(getConfig().siteUrl, locale, path) };
}
