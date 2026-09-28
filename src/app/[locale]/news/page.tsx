import type { Metadata } from 'next';
import Link from 'next/link';
import { Pagination } from '@/components/Pagination';
import { SmartImage } from '@/components/SmartImage';
import { countPosts, listPosts } from '@/lib/content/posts';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { withAlternates } from '@/lib/seo-meta';
import { pageCount, pageParam } from '@/lib/pagination';
import { formatDate, localePath } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';

const PER_PAGE = 12;

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string | string[] }> };

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  return withAlternates(locale, '/news', { title: makeT(locale)('news.title') });
}

export default async function NewsPage({ params, searchParams }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const pages = pageCount(countPosts({ publishedOnly: true }), PER_PAGE);
  const current = pageParam((await searchParams).page, pages);
  const posts = listPosts(locale, { publishedOnly: true, limit: PER_PAGE, offset: (current - 1) * PER_PAGE });
  const hrefFor = (n: number) => (n === 1 ? localePath(locale, '/news') : `${localePath(locale, '/news')}?page=${n}`);
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="mb-8 text-4xl font-bold">{t('news.title')}</h1>
      {posts.length === 0 ? (
        <p>{t('news.empty')}</p>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <Link key={p.id} href={localePath(locale, `/news/${p.slug}`)} className="overflow-hidden rounded-2xl border border-cocoa/10 bg-surface shadow-sm">
              <SmartImage src={imageUrl(p.coverImage)} alt={p.title} sizes="post" className="aspect-[16/9] w-full" />
              <div className="p-5">
                <p className="text-xs text-cocoa/75">{p.publishedAt ? formatDate(p.publishedAt, locale) : ''}</p>
                <h2 className="mt-1 font-serif text-xl font-semibold">{p.title}</h2>
                {p.excerpt && <p className="mt-2 line-clamp-3 text-sm text-cocoa/80">{p.excerpt}</p>}
                <p className="mt-3 text-sm font-semibold text-caramel-dark">{t('common.readMore')}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
      <Pagination
        current={current}
        pages={pages}
        hrefFor={hrefFor}
        labels={{ prev: t('common.prev'), next: t('common.next'), page: t('common.pagination') }}
        className="mt-10"
      />
    </main>
  );
}
