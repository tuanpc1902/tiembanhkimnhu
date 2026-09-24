import type { LocalizedMenuItem } from '@/lib/content/menu';
import type { Locale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { formatPrice } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';
import { SmartImage } from './SmartImage';

export function MenuCard({ item, locale }: { item: LocalizedMenuItem; locale: Locale }) {
  const t = makeT(locale);
  const price = formatPrice(item.price, locale);
  return (
    <article className="overflow-hidden rounded-2xl border border-cocoa/10 bg-white shadow-sm">
      <div className="relative">
        <SmartImage src={imageUrl(item.image)} alt={item.name} className="aspect-[4/3] w-full" />
        {!item.isAvailable && (
          <span className="absolute left-3 top-3 rounded-full bg-cocoa px-3 py-1 text-xs text-cream">{t('common.unavailable')}</span>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-serif text-lg font-semibold">{item.name}</h3>
        {item.description && <p className="mt-1 line-clamp-3 text-sm text-cocoa/80">{item.description}</p>}
        <p className="mt-3 font-semibold text-caramel-dark">{price ?? t('common.contactPrice')}</p>
      </div>
    </article>
  );
}
