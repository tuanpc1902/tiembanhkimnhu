import type { Metadata } from 'next';
import { TrackForm } from '@/components/track/TrackForm';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // Personal look-up: nothing here is worth indexing.
  return { title: makeT(await resolveLocale(params))('track.title'), robots: { index: false } };
}

export default async function TrackPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="mb-3 text-4xl font-bold">{t('track.title')}</h1>
      <p className="mb-6 text-cocoa/80">{t('track.intro')}</p>
      <TrackForm
        locale={locale}
        labels={{
          code: t('track.code'),
          phone: t('track.phone'),
          submit: t('track.submit'),
          searching: t('track.searching'),
          cancel: t('order.cancel'),
          cancelConfirm: t('order.cancelConfirm'),
          cancelHelp: t('order.cancelHelp'),
          cancelled: t('track.cancelled'),
          orderCode: t('order.code'),
          total: t('order.total'),
          unpriced: t('basket.unpriced'),
          neededAt: t('order.neededAt'),
          pickup: t('order.pickup'),
          delivery: t('order.delivery'),
          'status.new': t('order.status.new'),
          'status.confirmed': t('order.status.confirmed'),
          'status.done': t('order.status.done'),
          'status.cancelled': t('order.status.cancelled'),
        }}
      />
    </main>
  );
}
