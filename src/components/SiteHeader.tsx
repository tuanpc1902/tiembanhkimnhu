import Link from 'next/link';
import { getSettings } from '@/lib/content/settings';
import type { Locale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { localePath, SHOP_NAME } from '@/lib/site';
import { AccountLink } from './auth/AccountLink';
import { BasketLink } from './basket/BasketLink';
import { MobileNav } from './MobileNav';

const LINKS = [
  // ['', 'nav.home'],
  ['/menu', 'nav.menu'],
  ['/gallery', 'nav.gallery'],
  ['/news', 'nav.news'],
  ['/teabreak', 'nav.teabreak'],
  ['/wholesale', 'nav.wholesale'],
  ['/about', 'nav.about'],
  ['/contact', 'nav.contact'],
] as const;

export async function SiteHeader({ locale }: { locale: Locale }) {
  const t = makeT(locale);
  const { logo } = getSettings(locale);
  // One list, two looks: compact pills in the header bar (wide screens), roomy rows in the dropdown (everything else).
  const links = (cls: string) =>
    LINKS.map(([path, key]) => (
      <Link key={key} href={localePath(locale, path)} className={`whitespace-nowrap rounded-full font-medium hover:bg-butter ${cls}`}>
        {t(key)}
      </Link>
    ));
  return (
    <header className="sticky top-0 z-30 border-b border-cocoa/10 bg-cream/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center min-[1440px]:max-w-7xl justify-between gap-2 px-4 py-3 sm:gap-4">
        <Link href={localePath(locale)} className="flex min-w-0 items-center gap-2 font-serif text-lg font-bold leading-tight sm:gap-3 sm:text-xl min-[1440px]:whitespace-nowrap">
          {logo && (
            // The shop name is written next to it, so the picture is decoration for screen readers.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={`/uploads/${logo}?w=320`} alt="" height={40} className="h-9 w-auto max-w-[5.5rem] shrink-0 object-contain sm:h-10 sm:max-w-32" />
          )}
          <span className="min-w-0">{SHOP_NAME}</span>
        </Link>
        <nav aria-label={t('nav.main')} className="hidden min-w-0 items-center gap-1 min-[1440px]:flex">{links('px-3 py-1.5 text-sm')}</nav>
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
          <Link href={localePath(locale, '/search')} aria-label={t('nav.search')} className="rounded-full px-2 py-1.5 text-base hover:bg-butter sm:px-2.5">
            <span aria-hidden>🔍</span>
          </Link>
          <AccountLink locale={locale} />
          <BasketLink href={localePath(locale, '/basket')} label={t('nav.basket')} />
          <MobileNav label={t('nav.open')} navLabel={t('nav.main')}>{links('px-4 py-2.5 text-base')}</MobileNav>
        </div>
      </div>
    </header>
  );
}
