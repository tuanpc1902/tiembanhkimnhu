import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactButtons } from '@/components/ContactButtons';
import { MenuCard } from '@/components/MenuCard';
import { firstString, intParam } from '@/lib/request-input';
import { flattenCategoryTree, listCategoryTree } from '@/lib/content/categories';
import { getMenuSections, MENU_SORTS, searchMenuItems, type MenuSort } from '@/lib/content/menu-browse';
import { getSettings } from '@/lib/content/settings';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { withAlternates } from '@/lib/seo-meta';
import { localePath } from '@/lib/site';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ q?: string | string[]; cat?: string | string[]; sort?: string | string[] }>;
};

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const locale = await resolveLocale(params);
  return withAlternates(locale, '/menu', { title: makeT(locale)('menu.title') });
}

const field = 'rounded-full border border-cocoa/30 bg-surface px-4 py-2 text-sm';

export default async function MenuPage({ params, searchParams }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const sp = await searchParams;
  const q = (firstString(sp.q) ?? '').trim().slice(0, 100);
  const categoryId = intParam(sp.cat);
  const sortRaw = firstString(sp.sort);
  const sort: MenuSort = MENU_SORTS.find((s) => s === sortRaw) ?? 'default';
  const filtered = q !== '' || categoryId !== undefined || sort !== 'default';

  const categories = flattenCategoryTree(listCategoryTree(locale));
  const results = filtered ? searchMenuItems(locale, { q, categoryId, sort }) : [];
  const sections = filtered ? [] : getMenuSections(locale);
  const menuPath = localePath(locale, '/menu');

  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-4xl font-bold">{t('menu.title')}</h1>
      <p className="mt-2 text-cocoa/80">{t('menu.orderHint')}</p>

      <form action={menuPath} role="search" className="mt-6 flex flex-wrap items-center gap-2">
        <input type="search" name="q" defaultValue={q} maxLength={100} placeholder={t('menu.searchPlaceholder')} aria-label={t('menu.searchPlaceholder')} className={`${field} min-w-56 flex-1`} />
        <select name="cat" defaultValue={categoryId ?? ''} aria-label={t('menu.allCategories')} className={field}>
          <option value="">{t('menu.allCategories')}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
        <select name="sort" defaultValue={sort} aria-label={t('menu.sort')} className={field}>
          {MENU_SORTS.map((s) => (
            <option key={s} value={s}>
              {t(`menu.sort.${s}`)}
            </option>
          ))}
        </select>
        <button type="submit" className="rounded-full bg-cocoa px-5 py-2 text-sm font-semibold text-cream hover:bg-caramel-dark">
          {t('menu.apply')}
        </button>
        {filtered && (
          <Link href={menuPath} className="px-2 text-sm underline">
            {t('menu.reset')}
          </Link>
        )}
      </form>

      {filtered ? (
        results.length === 0 ? (
          <p className="mt-10">{t('menu.noResults')}</p>
        ) : (
          <>
            <p className="mt-6 text-sm text-cocoa/75">
              {results.length} {t('menu.resultsCount')}
            </p>
            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {results.map((item) => (
                <MenuCard key={item.id} item={item} locale={locale} />
              ))}
            </div>
          </>
        )
      ) : sections.length === 0 ? (
        <p className="mt-10">{t('menu.empty')}</p>
      ) : (
        <>
          <nav aria-label={t('menu.categoriesNav')} className="mt-6 flex flex-wrap gap-2">
            {sections.map((s) => (
              <a key={s.categoryId} href={`#${s.slug}`} className="rounded-full border border-cocoa/20 px-4 py-1.5 text-sm hover:bg-butter">
                {s.title}
              </a>
            ))}
          </nav>
          {sections.map((s) => (
            <section key={s.categoryId} id={s.slug} className="mt-12 scroll-mt-24">
              <h2 className="mb-5 text-2xl font-bold">{s.title}</h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {s.items.map((item) => (
                  <MenuCard key={item.id} item={item} locale={locale} />
                ))}
              </div>
            </section>
          ))}
        </>
      )}
      <div className="mt-14">
        <ContactButtons locale={locale} settings={getSettings(locale)} />
      </div>
    </main>
  );
}
