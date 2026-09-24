import Link from 'next/link';
import type { Locale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { localePath, SHOP_NAME } from '@/lib/site';
import { LanguageSwitcher } from './LanguageSwitcher';

const LINKS = [
  ['', 'nav.home'],
  ['/menu', 'nav.menu'],
  ['/gallery', 'nav.gallery'],
  ['/news', 'nav.news'],
  ['/teabreak', 'nav.teabreak'],
  ['/wholesale', 'nav.wholesale'],
  ['/about', 'nav.about'],
  ['/contact', 'nav.contact'],
] as const;

export function SiteHeader({ locale }: { locale: Locale }) {
  const t = makeT(locale);
  const nav = LINKS.map(([path, key]) => (
    <Link key={key} href={localePath(locale, path)} className="rounded-full px-3 py-1.5 text-sm font-medium hover:bg-butter">
      {t(key)}
    </Link>
  ));
  return (
    <header className="sticky top-0 z-30 border-b border-cocoa/10 bg-cream/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href={localePath(locale)} className="font-serif text-xl font-bold">
          {SHOP_NAME}
        </Link>
        <nav className="hidden items-center gap-1 lg:flex">{nav}</nav>
        <div className="flex items-center gap-2">
          <LanguageSwitcher locale={locale} />
          <details className="relative lg:hidden">
            <summary aria-label={t('nav.open')} className="cursor-pointer list-none rounded-full border border-cocoa/20 px-3 py-1.5 text-sm">
              ☰
            </summary>
            <nav className="absolute right-0 mt-2 flex w-56 flex-col rounded-xl border border-cocoa/10 bg-cream p-2 shadow-lg">{nav}</nav>
          </details>
        </div>
      </div>
    </header>
  );
}
