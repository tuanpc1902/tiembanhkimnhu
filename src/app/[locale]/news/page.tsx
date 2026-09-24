import type { Metadata } from 'next';
import Link from 'next/link';
import { SmartImage } from '@/components/SmartImage';
import { listPosts } from '@/lib/content/posts';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { formatDate, localePath } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: makeT(await resolveLocale(params))('news.title') };
}

export default async function NewsPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const posts = listPosts(locale, { publishedOnly: true });
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="mb-8 text-4xl font-bold">{t('news.title')}</h1>
      {posts.length === 0 ? (
        <p>{t('news.empty')}</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <Link key={p.id} href={localePath(locale, `/news/${p.slug}`)} className="overflow-hidden rounded-2xl border border-cocoa/10 bg-white shadow-sm">
              <SmartImage src={imageUrl(p.coverImage)} alt={p.title} className="aspect-[16/9] w-full" />
              <div className="p-5">
                <p className="text-xs text-cocoa/60">{p.publishedAt ? formatDate(p.publishedAt, locale) : ''}</p>
                <h2 className="mt-1 font-serif text-xl font-semibold">{p.title}</h2>
                {p.excerpt && <p className="mt-2 text-sm text-cocoa/80">{p.excerpt}</p>}
                <p className="mt-3 text-sm font-semibold text-caramel-dark">{t('common.readMore')}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
