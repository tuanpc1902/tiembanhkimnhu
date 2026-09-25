import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FavouriteButton } from '@/components/auth/FavouriteButton';
import { ContactButtons } from '@/components/ContactButtons';
import { ItemGallery } from '@/components/ItemGallery';
import { MenuCard } from '@/components/MenuCard';
import { ShareButtons } from '@/components/ShareButtons';
import { AddToBasketButton } from '@/components/basket/AddToBasketButton';
import { getConfig } from '@/lib/config';
import { getMenuItemDetail, listRelatedMenuItems } from '@/lib/content/menu-browse';
import { getCurrentCustomer } from '@/lib/customer/current';
import { listFavouriteIds } from '@/lib/customer/favourites';
import { getSettings } from '@/lib/content/settings';
import { jsonLdString } from '@/lib/json-ld';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { withAlternates } from '@/lib/seo-meta';
import { absoluteUrl, facebookShareUrl } from '@/lib/share';
import { formatPrice, localePath } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';

type Props = { params: Promise<{ locale: string; id: string }> };

async function load(params: Props['params']) {
  const { id } = await params;
  const locale = await resolveLocale(params);
  const numeric = /^\d{1,9}$/.test(id) ? Number(id) : NaN;
  return { locale, item: Number.isInteger(numeric) ? getMenuItemDetail(locale, numeric) : undefined };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, item } = await load(params);
  if (!item) return {};
  const image = item.images[0] ? imageUrl(item.images[0]) : null;
  return withAlternates(locale, '/menu/' + item.id, {
    title: item.name,
    description: item.description || undefined,
    openGraph: { title: item.name, description: item.description || undefined, images: image ? [image] : undefined },
  });
}

export default async function MenuItemPage({ params }: Props) {
  const { locale, item } = await load(params);
  if (!item) notFound();
  const t = makeT(locale);
  const settings = getSettings(locale);
  const customer = await getCurrentCustomer();
  const isFavourite = customer ? listFavouriteIds(customer.customerId).includes(item.id) : false;
  const related = listRelatedMenuItems(locale, item.id);
  const price = formatPrice(item.price, locale);
  const menuHref = localePath(locale, '/menu');
  const siteUrl = getConfig().siteUrl;
  const url = absoluteUrl(siteUrl, `${menuHref}/${item.id}`);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: item.name,
    description: item.description || undefined,
    image: item.images.map((rel) => absoluteUrl(siteUrl, imageUrl(rel) ?? '')),
    category: item.category.name,
    offers:
      item.price > 0
        ? { '@type': 'Offer', priceCurrency: 'VND', price: item.price, availability: item.isAvailable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', url }
        : undefined,
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <Link href={`${menuHref}#${item.category.slug}`} className="text-sm text-caramel-dark underline">
        {t('item.back')} · {item.category.name}
      </Link>
      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <ItemGallery images={item.images} alt={item.name} photoLabel={t('item.photo')} />
        <div>
          <h1 className="text-3xl font-bold md:text-4xl">{item.name}</h1>
          <p className="mt-3 text-2xl font-semibold text-caramel-dark">{price ?? t('common.contactPrice')}</p>
          {!item.isAvailable && <p className="mt-2 inline-block rounded-full bg-cocoa px-3 py-1 text-xs text-cream">{t('common.unavailable')}</p>}
          {item.description && <p className="mt-5 whitespace-pre-line leading-relaxed">{item.description}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {item.isAvailable && (
              <AddToBasketButton
                item={{ id: item.id, name: item.name, price: item.price }}
                labels={{ add: t('basket.add'), added: t('basket.added') }}
              />
            )}
            <Link href={localePath(locale, '/basket')} className="text-sm font-semibold text-caramel-dark underline">
              {t('nav.basket')}
            </Link>
          </div>
          <div className="mt-4">
            <FavouriteButton
              itemId={item.id}
              initial={isFavourite}
              signedIn={!!customer}
              loginHref={`${localePath(locale, '/login')}?next=${encodeURIComponent(`${menuHref}/${item.id}`)}`}
              labels={{ add: t('fav.add'), remove: t('fav.remove'), login: t('fav.login') }}
            />
          </div>
          <div className="mt-6">
            <ContactButtons locale={locale} settings={settings} />
          </div>
          <div className="mt-8 border-t border-cocoa/10 pt-5">
            <ShareButtons
              url={url}
              facebookHref={facebookShareUrl(url)}
              labels={{ share: t('share.label'), facebook: t('share.facebook'), copy: t('share.copy'), copied: t('share.copied') }}
            />
          </div>
        </div>
      </div>
      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-2xl font-bold">{t('item.related')}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((r) => (
              <MenuCard key={r.id} item={r} locale={locale} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
