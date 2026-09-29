import type { Metadata } from 'next';
import Link from 'next/link';
import { MenuCard } from '@/components/MenuCard';
import { SmartImage } from '@/components/SmartImage';
import { firstString } from '@/lib/request-input';
import { searchMenuItems } from '@/lib/content/menu-browse';
import { searchPosts } from '@/lib/content/posts';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { formatDate, localePath } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ q?: string | string[] }> };

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  return { title: makeT(await resolveLocale(params))('search.title'), robots: { index: false } };
}

export default async function SearchPage({ params, searchParams }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const q = (firstString((await searchParams).q) ?? '').trim().slice(0, 100);
  const items = q ? searchMenuItems(locale, { q }).slice(0, 24) : [];
  const posts = q ? searchPosts(locale, q, 10) : [];
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="mb-6 text-4xl font-bold">{t('search.title')}</h1>
      <form action={localePath(locale, '/search')} role="search" className="mb-8 flex max-w-xl gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q}
          maxLength={100}
          placeholder={t('search.placeholder')}
          aria-label={t('nav.search')}
          className="min-w-0 flex-1 rounded-full border border-cocoa/30 bg-surface px-5 py-2.5"
        />
        <button type="submit" className="rounded-full bg-cocoa px-6 py-2.5 text-sm font-semibold text-cream hover:bg-caramel-dark">
          {t('nav.search')}
        </button>
      </form>
      {!q ? (
        <p>{t('search.prompt')}</p>
      ) : items.length === 0 && posts.length === 0 ? (
        <p>{t('search.none')}</p>
      ) : (
        <div className="space-y-12">
          {items.length > 0 && (
            <section>
              <h2 className="mb-4 text-2xl font-bold">{t('search.items')}</h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {items.map((item) => (
                  <MenuCard key={item.id} item={item} locale={locale} />
                ))}
              </div>
            </section>
          )}
          {posts.length > 0 && (
            <section>
              <h2 className="mb-4 text-2xl font-bold">{t('search.posts')}</h2>
              <ul className="space-y-4">
                {posts.map((p) => (
                  <li key={p.id}>
                    <Link href={localePath(locale, `/news/${p.slug}`)} className="flex gap-4 rounded-2xl border border-cocoa/10 bg-surface p-3 shadow-sm">
                      <SmartImage src={imageUrl(p.coverImage)} alt="" sizes="thumb" className="h-24 w-32 shrink-0 rounded-xl" />
                      <div className="min-w-0">
                        <p className="text-xs text-cocoa/75">{p.publishedAt ? formatDate(p.publishedAt, locale) : ''}</p>
                        <h3 className="font-serif text-lg font-semibold">{p.title}</h3>
                        {p.excerpt && <p className="line-clamp-2 text-sm text-cocoa/80">{p.excerpt}</p>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
