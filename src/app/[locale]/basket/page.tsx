import type { Metadata } from 'next';
import { BasketView } from '@/components/basket/BasketView';
import { getCustomer } from '@/lib/customer/accounts';
import { getCurrentCustomer } from '@/lib/customer/current';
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
  const session = await getCurrentCustomer();
  const customer = session ? getCustomer(session.customerId) : undefined;
  const back = encodeURIComponent(localePath(locale, '/basket'));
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
        customer={customer ? { name: customer.name, phone: customer.phone, address: customer.address, email: customer.email } : null}
        links={{ login: `${localePath(locale, '/login')}?next=${back}`, register: `${localePath(locale, '/register')}?next=${back}`, orders: localePath(locale, '/account/orders'), track: localePath(locale, '/track') }}
        checkout={{
          title: t('checkout.title'),
          guestHint: t('checkout.guestHint'),
          signedInAs: t('checkout.signedInAs'),
          name: t('checkout.name'),
          phone: t('checkout.phone'),
          address: t('checkout.address'),
          fulfilment: t('checkout.fulfilment'),
          pickup: t('checkout.pickup'),
          delivery: t('checkout.delivery'),
          neededAt: t('checkout.neededAt'),
          neededAtHint: t('checkout.neededAtHint'),
          track: t('checkout.track'),
          note: t('checkout.note'),
          place: t('checkout.place'),
          placing: t('checkout.placing'),
          doneTitle: t('checkout.doneTitle'),
          doneText: t('checkout.doneText'),
          viewOrders: t('checkout.viewOrders'),
          orderCode: t('checkout.orderCode'),
          orDirect: t('checkout.orDirect'),
          signIn: t('checkout.signIn'),
          register: t('checkout.register'),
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
