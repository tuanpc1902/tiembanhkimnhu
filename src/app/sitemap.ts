import type { MetadataRoute } from 'next';
import { getConfig } from '@/lib/config';
import { listMenuItems } from '@/lib/content/menu';
import { listPages } from '@/lib/content/pages';
import { listPosts } from '@/lib/content/posts';
import { LOCALES } from '@/lib/i18n/locales';
import { alternatesFor } from '@/lib/seo';
import { pageHref } from '@/lib/site';

export const dynamic = 'force-dynamic';

const PATHS = ['', '/menu', '/gallery', '/news', '/teabreak', '/wholesale', '/about', '/contact'];

export default function sitemap(): MetadataRoute.Sitemap {
  const site = getConfig().siteUrl;
  // One entry per language, each pointing at its translations.
  const entries = (path: string, lastModified?: Date): MetadataRoute.Sitemap =>
    LOCALES.map((l) => {
      const alt = alternatesFor(site, l, path);
      return { url: alt.canonical, ...(lastModified ? { lastModified } : {}), alternates: { languages: alt.languages } };
    });

  const staticPages = PATHS.flatMap((p) => entries(p));
  const infoPages = listPages('vi')
    .filter((p) => p.group !== 'main')
    .flatMap((p) => entries(pageHref('vi', p.key).replace(/^\/vi/, '')));
  const items = listMenuItems('vi', { includeUnavailable: true }).flatMap((i) => entries(`/menu/${i.id}`));
  const posts = listPosts('vi', { publishedOnly: true }).flatMap((p) =>
    entries(`/news/${p.slug}`, p.publishedAt ? new Date(p.publishedAt) : undefined),
  );
  return [...staticPages, ...infoPages, ...items, ...posts];
}
