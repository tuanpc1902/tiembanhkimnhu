import type { Metadata } from 'next';
import { ContactButtons } from '@/components/ContactButtons';
import { MenuCard } from '@/components/MenuCard';
import { getMenuSections } from '@/lib/content/menu';
import { getSettings } from '@/lib/content/settings';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: makeT(await resolveLocale(params))('menu.title') };
}

export default async function MenuPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const sections = getMenuSections(locale);
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="text-4xl font-bold">{t('menu.title')}</h1>
      <p className="mt-2 text-cocoa/80">{t('menu.orderHint')}</p>
      {sections.length === 0 ? (
        <p className="mt-10">{t('menu.empty')}</p>
      ) : (
        <>
          <nav className="mt-6 flex flex-wrap gap-2">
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
