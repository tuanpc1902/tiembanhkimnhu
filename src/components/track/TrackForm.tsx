'use client';

import { useState, useTransition } from 'react';
import { cancelTrackedOrderAction, trackOrderAction, type TrackedOrder } from '@/app/[locale]/track/actions';
import type { Locale } from '@/lib/i18n/locales';
import { formatDateTime, formatPrice } from '@/lib/site';

type Labels = Record<
  | 'code' | 'phone' | 'submit' | 'searching' | 'cancel' | 'cancelConfirm' | 'cancelHelp' | 'cancelled' | 'orderCode' | 'total' | 'unpriced' | 'neededAt' | 'pickup' | 'delivery'
  | 'status.new' | 'status.confirmed' | 'status.done' | 'status.cancelled',
  string
>;

const STATUS_STYLE = { new: 'bg-butter', confirmed: 'bg-blue-100 text-blue-900', done: 'bg-green-100 text-green-900', cancelled: 'bg-cocoa/10 text-cocoa/75' } as const;
const control = 'mt-1 w-full rounded-xl border border-cocoa/30 bg-surface px-4 py-2.5';

/** Look an order up by code + phone. Submitted through onSubmit so the typed values survive an error. */
export function TrackForm({ locale, labels }: { locale: Locale; labels: Labels }) {
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [creds, setCreds] = useState({ code: '', phone: '' });
  const money = (n: number) => formatPrice(n, locale) ?? '';

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const next = { code: String(data.get('code') ?? ''), phone: String(data.get('phone') ?? '') };
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const r = await trackOrderAction({ locale, ...next });
      if (!r.ok) {
        setOrder(null);
        setError(r.error);
        return;
      }
      setCreds(next);
      setOrder(r.order);
    });
  }

  function cancel() {
    if (!window.confirm(labels.cancelConfirm)) return;
    setError(null);
    startTransition(async () => {
      const r = await cancelTrackedOrderAction({ locale, ...creds });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setOrder((o) => (o ? { ...o, status: 'cancelled' } : o));
      setNotice(labels.cancelled);
    });
  }

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-cocoa/10 bg-surface p-5 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="tr-code" className="text-sm font-semibold">{labels.code}</label>
            <input id="tr-code" name="code" required maxLength={20} autoComplete="off" autoCapitalize="characters" className={control} />
          </div>
          <div>
            <label htmlFor="tr-phone" className="text-sm font-semibold">{labels.phone}</label>
            <input id="tr-phone" name="phone" type="tel" required maxLength={20} autoComplete="tel" className={control} />
          </div>
        </div>
        <div aria-live="polite">
          {error && <p role="alert" className="rounded-lg bg-berry/10 px-4 py-2 text-sm text-berry">{error}</p>}
          {notice && <p role="status" className="rounded-lg bg-green-50 px-4 py-2 text-sm text-green-900">{notice}</p>}
        </div>
        <button type="submit" disabled={pending} className="rounded-full bg-cocoa px-6 py-2.5 text-sm font-semibold text-cream hover:bg-caramel-dark disabled:opacity-60">
          {pending ? labels.searching : labels.submit}
        </button>
      </form>

      {order && (
        <section className="rounded-2xl border border-cocoa/10 bg-surface p-5 shadow-sm" aria-label={`${labels.orderCode} ${order.code}`} data-testid="tracked-order">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <p className="font-semibold">{labels.orderCode} {order.code}</p>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[order.status]}`}>{labels[`status.${order.status}`]}</span>
            <span className="ml-auto text-xs text-cocoa/75">{formatDateTime(order.createdAt, locale)}</span>
          </div>
          <p className="mt-2 text-sm text-cocoa/75">
            {labels[order.fulfilment]}
            {order.neededAt !== null && <> · {labels.neededAt} {formatDateTime(order.neededAt, locale)}</>}
          </p>
          <ul className="mt-3 space-y-1 text-sm">
            {order.items.map((i, n) => (
              <li key={n} className="flex justify-between gap-3">
                <span className="min-w-0">{i.qty} × {i.name}</span>
                <span className="shrink-0 text-cocoa/75">{i.price > 0 ? money(i.price * i.qty) : labels.unpriced}</span>
              </li>
            ))}
          </ul>
          {order.total > 0 && (
            <p className="mt-3 font-semibold">
              {labels.total}: {money(order.total)}
              {order.hasUnpriced && <span className="text-sm font-normal text-cocoa/75"> + {labels.unpriced}</span>}
            </p>
          )}
          {order.status === 'new' && (
            <div className="mt-4 space-y-1">
              <button type="button" onClick={cancel} disabled={pending} className="rounded-full border border-berry px-5 py-2 text-sm font-semibold text-berry hover:bg-berry/10 disabled:opacity-60">
                {labels.cancel}
              </button>
              <p className="text-xs text-cocoa/75">{labels.cancelHelp}</p>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
