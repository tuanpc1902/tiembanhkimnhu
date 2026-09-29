import Link from 'next/link';
import type { LocalizedMenuItem } from '@/lib/content/menu';
import type { Locale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { formatPrice, localePath } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';
import { AddToBasketButton } from './basket/AddToBasketButton';
import { SmartImage } from './SmartImage';

export function MenuCard({ item, locale }: { item: LocalizedMenuItem; locale: Locale }) {
  const t = makeT(locale);
  const price = formatPrice(item.price, locale);
  const href = localePath(locale, `/menu/${item.id}`);
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-cocoa/10 bg-surface shadow-sm">
      <Link href={href} className="block" aria-label={item.name}>
        <div className="relative">
          <SmartImage src={imageUrl(item.image)} alt={item.name} className="aspect-[4/3] w-full" />
          {!item.isAvailable && (
            <span className="absolute left-3 top-3 rounded-full bg-cocoa px-3 py-1 text-xs text-cream">{t('common.unavailable')}</span>
          )}
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-serif text-lg font-semibold">
          <Link href={href} className="hover:underline">
            {item.name}
          </Link>
        </h3>
        {item.description && <p className="mt-1 line-clamp-3 text-sm text-cocoa/80">{item.description}</p>}
        <p className="mt-3 font-semibold text-caramel-dark">{price ?? t('common.contactPrice')}</p>
        {item.isAvailable && (
          <AddToBasketButton
            item={{ id: item.id, name: item.name, price: item.price }}
            labels={{ add: t('basket.add'), added: t('basket.added') }}
            className="mt-3 self-start !px-4 !py-1.5"
          />
        )}
      </div>
    </article>
  );
}
