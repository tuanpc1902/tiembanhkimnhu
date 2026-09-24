import type { Metadata } from 'next';
import { GalleryGrid } from '@/components/GalleryGrid';
import { listGallery } from '@/lib/content/gallery';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { withAlternates } from '@/lib/seo-meta';
import { SHOP_NAME } from '@/lib/site';
import { imageUrl } from '@/lib/uploads/path';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await resolveLocale(params);
  return withAlternates(locale, '/gallery', { title: makeT(locale)('gallery.title') });
}

export default async function GalleryPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const images = listGallery(locale).map((g) => ({
    id: g.id,
    src: imageUrl(g.image)!,
    alt: g.caption || SHOP_NAME,
    caption: g.caption,
  }));
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="mb-8 text-4xl font-bold">{t('gallery.title')}</h1>
      {images.length === 0 ? <p>{t('gallery.empty')}</p> : <GalleryGrid images={images} closeLabel={t('gallery.close')} />}
    </main>
  );
}
