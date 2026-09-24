import type { Metadata } from 'next';
import { ContentPage } from '@/components/ContentPage';
import { getPage } from '@/lib/content/pages';
import { resolveLocale } from '@/lib/i18n/route';
import { metaDescription } from '@/lib/content/plain-text';
import { withAlternates } from '@/lib/seo-meta';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const page = getPage(locale, 'wholesale');
  return withAlternates(locale, '/wholesale', { title: page?.title, description: metaDescription(page?.body ?? '') });
}

export default async function WholesalePage({ params }: Props) {
  return <ContentPage locale={await resolveLocale(params)} pageKey="wholesale" />;
}
