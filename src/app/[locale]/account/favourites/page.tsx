import type { Metadata } from 'next';
import Link from 'next/link';
import { AccountNav } from '@/components/auth/AccountNav';
import { MenuCard } from '@/components/MenuCard';
import { requireCustomer } from '@/lib/customer/current';
import { listFavouriteItems } from '@/lib/customer/favourites';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { localePath } from '@/lib/site';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: makeT(await resolveLocale(params))('account.favourites'), robots: { index: false } };
}

export default async function AccountFavouritesPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const session = await requireCustomer(locale, localePath(locale, '/account/favourites'));
  const items = listFavouriteItems(session.customerId, locale);
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="mb-6 text-3xl font-bold">{t('account.title')}</h1>
      <AccountNav locale={locale} current="favourites" />
      {items.length === 0 ? (
        <div className="space-y-4">
          <p>{t('account.noFavourites')}</p>
          <Link href={localePath(locale, '/menu')} className="inline-block rounded-full bg-cocoa px-5 py-2 text-sm font-semibold text-cream">
            {t('account.backToMenu')}
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <MenuCard key={item.id} item={item} locale={locale} />
          ))}
        </div>
      )}
    </main>
  );
}
