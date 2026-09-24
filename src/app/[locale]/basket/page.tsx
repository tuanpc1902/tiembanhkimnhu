import type { Metadata } from 'next';
import { BasketView } from '@/components/basket/BasketView';
import { getSettings, telHref } from '@/lib/content/settings';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { localePath } from '@/lib/site';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  // The basket is per visitor and empty for crawlers: keep it out of search results.
  return { title: makeT(await resolveLocale(params))('basket.title'), robots: { index: false } };
}

export default async function BasketPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const s = getSettings(locale);
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="mb-6 text-4xl font-bold">{t('basket.title')}</h1>
      <BasketView
        locale={locale}
        menuHref={localePath(locale, '/menu')}
        contact={{ phoneHref: s.phone ? telHref(s.phone) : null, zalo: s.zalo, email: s.email }}
        order={{
          intro: t('basket.msgIntro'),
          total: t('basket.total'),
          contactPrice: t('basket.contactPrice'),
          outro: t('basket.msgOutro'),
          subject: t('basket.msgSubject'),
        }}
        labels={{
          empty: t('basket.empty'),
          browse: t('basket.browse'),
          qty: t('basket.qty'),
          remove: t('basket.remove'),
          total: t('basket.total'),
          unpriced: t('basket.unpriced'),
          note: t('basket.note'),
          copyZalo: t('basket.copyZalo'),
          copied: t('basket.copied'),
          call: t('basket.call'),
          email: t('basket.email'),
          clear: t('basket.clear'),
          hint: t('basket.hint'),
        }}
      />
    </main>
  );
}
