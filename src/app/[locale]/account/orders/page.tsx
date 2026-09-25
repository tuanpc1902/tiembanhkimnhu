import type { Metadata } from 'next';
import Link from 'next/link';
import { AccountNav } from '@/components/auth/AccountNav';
import { requireCustomer } from '@/lib/customer/current';
import { resolveLocale } from '@/lib/i18n/route';
import { makeT } from '@/lib/i18n/ui-strings';
import { listCustomerOrders } from '@/lib/orders';
import { formatDateTime, formatPrice, localePath } from '@/lib/site';

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: makeT(await resolveLocale(params))('account.orders'), robots: { index: false } };
}

const STATUS_STYLE = { new: 'bg-butter', confirmed: 'bg-blue-100 text-blue-900', done: 'bg-green-100 text-green-900', cancelled: 'bg-cocoa/10 text-cocoa/75' } as const;

export default async function AccountOrdersPage({ params }: Props) {
  const locale = await resolveLocale(params);
  const t = makeT(locale);
  const session = await requireCustomer(locale, localePath(locale, '/account/orders'));
  const orders = listCustomerOrders(session.customerId);
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="mb-6 text-3xl font-bold">{t('account.title')}</h1>
      <AccountNav locale={locale} current="orders" />
      {orders.length === 0 ? (
        <div className="space-y-4">
          <p>{t('account.noOrders')}</p>
          <Link href={localePath(locale, '/menu')} className="inline-block rounded-full bg-cocoa px-5 py-2 text-sm font-semibold text-cream">
            {t('account.backToMenu')}
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {orders.map((o) => (
            <li key={o.id} className="rounded-2xl border border-cocoa/10 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <p className="font-semibold">
                  {t('order.code')} {o.code}
                </p>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[o.status]}`}>{t(`order.status.${o.status}`)}</span>
                <span className="ml-auto text-xs text-cocoa/75">{formatDateTime(o.createdAt, locale)}</span>
              </div>
              <ul className="mt-3 space-y-1 text-sm">
                {o.items.map((i) => (
                  <li key={i.id} className="flex justify-between gap-3">
                    <span className="min-w-0">
                      {i.qty} × {i.name}
                    </span>
                    <span className="shrink-0 text-cocoa/75">{i.price > 0 ? formatPrice(i.price * i.qty, locale) : t('basket.unpriced')}</span>
                  </li>
                ))}
              </ul>
              {o.total > 0 && (
                <p className="mt-3 font-semibold">
                  {t('order.total')}: {formatPrice(o.total, locale)}
                  {o.hasUnpriced && <span className="text-sm font-normal text-cocoa/75"> + {t('basket.unpriced')}</span>}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
