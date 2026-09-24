import type { MetadataRoute } from 'next';
import { getConfig } from '@/lib/config';
import { listPosts } from '@/lib/content/posts';
import { LOCALES } from '@/lib/i18n/locales';
import { localePath } from '@/lib/site';

export const dynamic = 'force-dynamic';

const PATHS = ['', '/menu', '/gallery', '/news', '/teabreak', '/wholesale', '/about', '/contact'];

export default function sitemap(): MetadataRoute.Sitemap {
  const base = getConfig().siteUrl.replace(/\/$/, '');
  const pages = LOCALES.flatMap((l) => PATHS.map((p) => ({ url: `${base}${localePath(l, p)}` })));
  const posts = listPosts('vi', { publishedOnly: true }).flatMap((p) =>
    LOCALES.map((l) => ({ url: `${base}${localePath(l, `/news/${p.slug}`)}`, lastModified: p.publishedAt ? new Date(p.publishedAt) : undefined })),
  );
  return [...pages, ...posts];
}
