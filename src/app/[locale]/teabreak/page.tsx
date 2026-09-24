import type { Metadata } from 'next';
import { ContentPage } from '@/components/ContentPage';
import { getPage } from '@/lib/content/pages';
import { resolveLocale } from '@/lib/i18n/route';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: getPage(await resolveLocale(params), 'teabreak')?.title };
}

export default async function TeabreakPage({ params }: Props) {
  return <ContentPage locale={await resolveLocale(params)} pageKey="teabreak" />;
}
