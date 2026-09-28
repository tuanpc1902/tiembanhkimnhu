import Link from 'next/link';
import type { Locale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { localePath } from '@/lib/site';

/** Tabs across the account pages. */
export function AccountNav({ locale, current }: { locale: Locale; current: 'profile' | 'orders' | 'favourites' }) {
  const t = makeT(locale);
  const items = [
    ['profile', '/account', t('account.profile')],
    ['orders', '/account/orders', t('account.orders')],
    ['favourites', '/account/favourites', t('account.favourites')],
  ] as const;
  return (
    <nav aria-label={t('account.title')} className="mb-8 flex flex-wrap gap-2">
      {items.map(([key, path, label]) => (
        <Link
          key={key}
          href={localePath(locale, path)}
          aria-current={key === current ? 'page' : undefined}
          className={`rounded-full border px-4 py-1.5 text-sm font-medium ${key === current ? 'border-cocoa bg-cocoa text-cream' : 'border-cocoa/20 hover:bg-butter'}`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
