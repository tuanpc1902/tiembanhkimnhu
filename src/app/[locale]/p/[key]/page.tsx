import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ContentPage } from '@/components/ContentPage';
import { getPage } from '@/lib/content/pages';
import { isPageKey } from '@/lib/content/page-keys';
import { resolveLocale } from '@/lib/i18n/route';

type Props = { params: Promise<{ locale: string; key: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { key } = await params;
  const locale = await resolveLocale(params);
  return { title: isPageKey(key) ? getPage(locale, key)?.title : undefined };
}

/** Info and policy pages (returns, privacy, shipping, careers, ...) share this one route. */
export default async function GenericPage({ params }: Props) {
  const { key } = await params;
  if (!isPageKey(key)) notFound();
  return <ContentPage locale={await resolveLocale(params)} pageKey={key} />;
}
