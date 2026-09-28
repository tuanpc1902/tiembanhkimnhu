import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactButtons } from '@/components/ContactButtons';
import { MenuCard } from '@/components/MenuCard';
import { SmartImage } from '@/components/SmartImage';
import { listCategoryTree } from '@/lib/content/categories';
import { listMenuItems } from '@/lib/content/menu';
import { getCategoryTiles } from '@/lib/content/menu-browse';
import { listPosts } from '@/lib/content/posts';
import { getSettings } from '@/lib/content/settings';
import { parseHighlights, splitLines } from '@/lib/content/text-lines';
import { getConfig } from '@/lib/config';
import { jsonLdString } from '@/lib/json-ld';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { localBusinessJsonLd } from '@/lib/seo';
import { withAlternates } from '@/lib/seo-meta';
import { formatDate, localePath, SHOP_NAME } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  return withAlternates(await resolveLocale(params), '');
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const s = getSettings(locale);
  const featured = listMenuItems(locale, { featuredOnly: true, limit: 8 });
  const news = listPosts(locale, { publishedOnly: true, limit: 3 });
  const seasonal = listCategoryTree(locale).find((c) => c.isSeasonal);
  const tiles = getCategoryTiles(locale);
  const highlights = parseHighlights(s.highlights);
  const partners = splitLines(s.deliveryPartners);
  const menuHref = localePath(locale, '/menu');

  const jsonLd = localBusinessJsonLd(getConfig().siteUrl, locale, SHOP_NAME, s);

  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <section className="bg-butter/60">
        <div className={`mx-auto grid max-w-6xl items-center gap-8 px-4 py-16 md:py-24 ${s.heroImage ? 'md:grid-cols-2' : ''}`}>
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-caramel-dark">{SHOP_NAME}</p>
            <h1 className="mt-3 max-w-2xl text-4xl font-bold leading-tight md:text-5xl">{s.tagline || SHOP_NAME}</h1>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={menuHref} className="rounded-full bg-cocoa px-6 py-3 text-sm font-semibold text-cream hover:bg-caramel-dark">
                {t('home.viewMenu')}
              </Link>
            </div>
            <div className="mt-6">
              <ContactButtons locale={locale} settings={s} />
            </div>
          </div>
          {s.heroImage && <SmartImage src={imageUrl(s.heroImage)} alt={SHOP_NAME} sizes="hero" priority className="aspect-[4/3] w-full rounded-3xl shadow-lg" />}
        </div>
      </section>

      {s.seasonalBannerEnabled === '1' && (s.seasonalBannerTitle || s.seasonalBannerText) && (
        <section className="mx-auto mt-8 max-w-6xl px-4">
          <div className="rounded-2xl bg-berry p-6 text-cream md:p-8">
            <h2 className="text-2xl font-bold">{s.seasonalBannerTitle}</h2>
            {s.seasonalBannerText && <p className="mt-2 whitespace-pre-line">{s.seasonalBannerText}</p>}
            <Link href={seasonal ? `${menuHref}#${seasonal.slug}` : menuHref} className="mt-4 inline-block rounded-full bg-cream px-5 py-2 text-sm font-semibold text-cocoa">
              {t('home.seasonalCta')}
            </Link>
          </div>
        </section>
      )}

      {tiles.length > 0 && (
        <section className="mx-auto mt-14 max-w-6xl px-4" aria-labelledby="home-categories">
          <h2 id="home-categories" className="mb-6 text-3xl font-bold">{t('home.categories')}</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {tiles.map((c) => (
              <Link key={c.id} href={`${menuHref}#${c.slug}`} className="group overflow-hidden rounded-2xl border border-cocoa/10 bg-surface shadow-sm">
                <SmartImage src={c.cover ? imageUrl(c.cover) : null} alt={c.name} sizes="tile" className="aspect-square w-full transition group-hover:scale-105" />
                <div className="p-3">
                  <h3 className="font-serif text-base font-semibold">{c.name}</h3>
                  <p className="text-xs text-cocoa/75">{c.count} {t('home.itemsCount')}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {featured.length > 0 && (
        <section className="mx-auto mt-14 max-w-6xl px-4">
          <h2 className="mb-6 text-3xl font-bold">{t('home.featured')}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((item) => (
              <MenuCard key={item.id} item={item} locale={locale} />
            ))}
          </div>
        </section>
      )}

      {highlights.length > 0 && (
        <section className="mx-auto mt-14 max-w-6xl px-4" aria-labelledby="home-highlights">
          <h2 id="home-highlights" className="mb-6 text-3xl font-bold">{t('home.highlights')}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {highlights.map((h) => (
              <div key={h.title} className="rounded-2xl border border-cocoa/10 bg-butter/50 p-5">
                <h3 className="font-serif text-lg font-semibold">{h.title}</h3>
                {h.text && <p className="mt-1 text-sm leading-relaxed">{h.text}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {(s.deliveryPolicy || partners.length > 0) && (
        <section className="mx-auto mt-14 max-w-6xl px-4" aria-labelledby="home-delivery">
          <div className="rounded-2xl bg-cocoa p-6 text-cream md:p-8">
            <h2 id="home-delivery" className="text-2xl font-bold">{t('home.delivery')}</h2>
            {s.deliveryPolicy && <p className="mt-2 whitespace-pre-line leading-relaxed">{s.deliveryPolicy}</p>}
            {partners.length > 0 && (
              <div className="mt-4">
                <p className="text-sm font-semibold">{t('home.deliveryPartners')}</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {partners.map((p) => (
                    <li key={p} className="rounded-full bg-cream/15 px-4 py-1 text-sm">{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {(s.aboutText || s.openingHours) && (
        <section className="mx-auto mt-14 grid max-w-6xl gap-8 px-4 md:grid-cols-2">
          {s.aboutText && (
            <div>
              <h2 className="mb-3 text-3xl font-bold">{t('home.aboutTitle')}</h2>
              <p className="whitespace-pre-line leading-relaxed">{s.aboutText}</p>
            </div>
          )}
          {s.openingHours && (
            <div>
              <h2 className="mb-3 text-3xl font-bold">{t('home.hours')}</h2>
              <p className="whitespace-pre-line leading-relaxed">{s.openingHours}</p>
            </div>
          )}
        </section>
      )}

      {news.length > 0 && (
        <section className="mx-auto mt-14 max-w-6xl px-4">
          <h2 className="mb-6 text-3xl font-bold">{t('home.latestNews')}</h2>
          <div className="grid gap-5 md:grid-cols-3">
            {news.map((p) => (
              <Link key={p.id} href={localePath(locale, `/news/${p.slug}`)} className="overflow-hidden rounded-2xl border border-cocoa/10 bg-surface shadow-sm">
                <SmartImage src={imageUrl(p.coverImage)} alt={p.title} sizes="post" className="aspect-[16/9] w-full" />
                <div className="p-4">
                  <p className="text-xs text-cocoa/75">{p.publishedAt ? formatDate(p.publishedAt, locale) : ''}</p>
                  <h3 className="mt-1 font-serif text-lg font-semibold">{p.title}</h3>
                  {p.excerpt && <p className="mt-1 line-clamp-2 text-sm text-cocoa/80">{p.excerpt}</p>}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
