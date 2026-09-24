import Link from 'next/link';
import type { Locale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { localePath, SHOP_NAME } from '@/lib/site';
import { BasketLink } from './basket/BasketLink';
import { LanguageSwitcher } from './LanguageSwitcher';
import { MobileNav } from './MobileNav';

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
    <Link key={key} href={localePath(locale, path)} className="whitespace-nowrap rounded-full px-2.5 py-1.5 text-sm font-medium hover:bg-butter xl:px-3">
      {t(key)}
    </Link>
  ));
  return (
    <header className="sticky top-0 z-30 border-b border-cocoa/10 bg-cream/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Link href={localePath(locale)} className="whitespace-nowrap font-serif text-xl font-bold">
          {SHOP_NAME}
        </Link>
        <nav className="hidden items-center gap-0.5 lg:flex xl:gap-1">{nav}</nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <Link href={localePath(locale, '/search')} aria-label={t('nav.search')} className="rounded-full px-2.5 py-1.5 text-base hover:bg-butter">
            <span aria-hidden>🔍</span>
          </Link>
          <BasketLink href={localePath(locale, '/basket')} label={t('nav.basket')} />
          <LanguageSwitcher locale={locale} />
          <MobileNav label={t('nav.open')}>{nav}</MobileNav>
        </div>
      </div>
    </header>
  );
}
