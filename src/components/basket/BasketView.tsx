'use client';

import Link from 'next/link';
import { useState, useSyncExternalStore, useTransition } from 'react';
import { placeOrderAction } from '@/app/[locale]/basket/actions';
import { basketTotal, orderMessage, MAX_LINE_QTY, type OrderLabels } from '@/lib/basket';
import type { Locale } from '@/lib/i18n/locales';
import { formatPrice } from '@/lib/site';
import { useBasket } from './useBasket';

type CheckoutLabels = Record<
  'title' | 'guestHint' | 'signedInAs' | 'name' | 'phone' | 'address' | 'fulfilment' | 'pickup' | 'delivery' | 'neededAt' | 'neededAtHint' | 'track' | 'note' | 'place' | 'placing' | 'doneTitle' | 'doneText' | 'viewOrders' | 'orderCode' | 'orDirect' | 'signIn' | 'register',
  string
>;

type Props = {
  locale: Locale;
  menuHref: string;
  contact: { phoneHref: string | null; zalo: string; email: string };
  order: OrderLabels & { subject: string };
  labels: Record<'empty' | 'browse' | 'qty' | 'remove' | 'total' | 'unpriced' | 'note' | 'copyZalo' | 'copied' | 'call' | 'email' | 'clear' | 'hint', string>;
  checkout: CheckoutLabels;
  /** Details of the signed-in shopper, used to fill the form in; null for guests. */
  customer: { name: string; phone: string; address: string; email: string } | null;
  links: { login: string; register: string; orders: string; track: string };
};

type Placed = { code: string; total: number; hasUnpriced: boolean; signedIn: boolean; message: string };

const noSubscribe = () => () => {};
const vietnamNow = () => new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 16);
const btn = 'rounded-full border border-cocoa/30 px-5 py-2 text-sm font-semibold hover:bg-butter';
const control = 'mt-1 w-full rounded-xl border border-cocoa/30 bg-surface px-4 py-2.5';

export function BasketView({ locale, menuHref, contact, order, labels, checkout, customer, links }: Props) {
  const { lines, setQty, remove, clear } = useBasket();
  const [copied, setCopied] = useState(false);
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [fulfilment, setFulfilment] = useState<'pickup' | 'delivery'>('pickup');
  // Earliest date the picker offers, in Vietnam time (UTC+7). The server has no "now" for the visitor, so it renders none and the browser adds it.
  const earliest = useSyncExternalStore(noSubscribe, vietnamNow, () => undefined);
  const money = (n: number) => formatPrice(n, locale) ?? '';

  async function copyAndOpenZalo(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      window.prompt(labels.copyZalo, text);
    }
    if (contact.zalo) window.open(contact.zalo, '_blank', 'noopener,noreferrer');
  }

  // After an order is sent the basket is empty, so the confirmation must come before the "empty basket" view.
  if (placed) {
    return (
      <div className="space-y-5 rounded-2xl border border-green-700/30 bg-green-50 p-6" role="status">
        <h2 className="text-2xl font-bold">{checkout.doneTitle}</h2>
        <p className="text-lg font-semibold">
          {checkout.orderCode}: <span data-testid="order-code">{placed.code}</span>
        </p>
        {placed.total > 0 && (
          <p>
            {labels.total}: {money(placed.total)}
            {placed.hasUnpriced && <span className="text-sm text-cocoa/75"> + {labels.unpriced}</span>}
          </p>
        )}
        <p className="text-sm">{checkout.doneText}</p>
        <div className="flex flex-wrap gap-3">
          {contact.zalo && (
            <button type="button" onClick={() => copyAndOpenZalo(placed.message)} className="rounded-full bg-cocoa px-5 py-2 text-sm font-semibold text-cream hover:bg-caramel-dark">
              {copied ? labels.copied : labels.copyZalo}
            </button>
          )}
          {contact.phoneHref && (
            <a href={contact.phoneHref} className={btn}>
              {labels.call}
            </a>
          )}
          {placed.signedIn ? (
            <Link href={links.orders} className={btn}>
              {checkout.viewOrders}
            </Link>
          ) : (
            <Link href={links.register} className={btn}>
              {checkout.register}
            </Link>
          )}
          <Link href={links.track} className="px-3 py-2 text-sm text-cocoa/75 underline">
            {checkout.track}
          </Link>
          <Link href={menuHref} className="px-3 py-2 text-sm text-cocoa/75 underline">
            {labels.browse}
          </Link>
        </div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="space-y-4">
        <p>{labels.empty}</p>
        <Link href={menuHref} className="inline-block rounded-full bg-cocoa px-5 py-2 text-sm font-semibold text-cream">
          {labels.browse}
        </Link>
      </div>
    );
  }

  const message = orderMessage(lines, order, money);
  const { amount, hasUnpriced } = basketTotal(lines);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? '');
    const snapshotMessage = message;
    setError(null);
    startTransition(async () => {
      const result = await placeOrderAction({
        locale,
        name: text('name'),
        phone: text('phone'),
        address: text('address'),
        fulfilment,
        neededAt: text('neededAt'),
        note: text('note'),
        lines: lines.map((l) => ({ id: l.id, qty: l.qty })), // no prices: the server reads them from the menu
      });
      if (!result.ok) {
        setError(result.error); // typed values stay in the form
        return;
      }
      setPlaced({ code: result.code, total: result.total, hasUnpriced: result.hasUnpriced, signedIn: result.signedIn, message: `${checkout.orderCode}: ${result.code}\n${snapshotMessage}` });
      clear();
    });
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-cocoa/75">{labels.hint}</p>
      <ul className="divide-y divide-cocoa/10 rounded-2xl border border-cocoa/10 bg-surface">
        {lines.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-3 p-4">
            <Link href={`${menuHref}/${l.id}`} className="min-w-0 flex-1 font-serif text-lg font-semibold hover:underline">
              {l.name}
            </Link>
            <span className="text-sm text-caramel-dark">{l.price > 0 ? money(l.price) : labels.unpriced}</span>
            <label className="flex items-center gap-2 text-sm">
              {labels.qty}
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_LINE_QTY}
                value={l.qty}
                onChange={(e) => setQty(l.id, e.currentTarget.valueAsNumber)}
                className="w-16 rounded-lg border border-cocoa/30 px-2 py-1"
              />
            </label>
            <button type="button" onClick={() => remove(l.id)} className="text-sm text-berry underline">
              {labels.remove}
            </button>
          </li>
        ))}
      </ul>
      {amount > 0 && (
        <p className="text-lg font-semibold">
          {labels.total}: {money(amount)}
          {hasUnpriced && <span className="text-sm font-normal text-cocoa/75"> + {labels.unpriced}</span>}
        </p>
      )}

      <form onSubmit={submit} className="space-y-4 rounded-2xl border border-cocoa/10 bg-surface p-5 shadow-sm" aria-labelledby="checkout-title">
        <h2 id="checkout-title" className="text-xl font-bold">
          {checkout.title}
        </h2>
        {customer ? (
          <p className="text-sm text-cocoa/75">
            {checkout.signedInAs} {customer.email}
          </p>
        ) : (
          <p className="text-sm text-cocoa/75">
            {checkout.guestHint}{' '}
            <Link href={links.login} className="font-semibold text-caramel-dark underline">
              {checkout.signIn}
            </Link>
            {' · '}
            <Link href={links.register} className="font-semibold text-caramel-dark underline">
              {checkout.register}
            </Link>
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="co-name" className="text-sm font-semibold">
              {checkout.name}
            </label>
            <input id="co-name" name="name" required maxLength={100} autoComplete="name" defaultValue={customer?.name ?? ''} className={control} />
          </div>
          <div>
            <label htmlFor="co-phone" className="text-sm font-semibold">
              {checkout.phone}
            </label>
            <input id="co-phone" name="phone" type="tel" required maxLength={20} autoComplete="tel" defaultValue={customer?.phone ?? ''} className={control} />
          </div>
        </div>
        <fieldset>
          <legend className="text-sm font-semibold">{checkout.fulfilment}</legend>
          <div className="mt-1 flex flex-wrap gap-x-6 gap-y-2">
            {(['pickup', 'delivery'] as const).map((v) => (
              <label key={v} className="flex items-center gap-2 text-sm">
                <input type="radio" name="fulfilment" value={v} checked={fulfilment === v} onChange={() => setFulfilment(v)} className="size-4 accent-caramel-dark" />
                {checkout[v]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="co-address" className="text-sm font-semibold">
              {checkout.address}
            </label>
            <input id="co-address" name="address" required={fulfilment === 'delivery'} maxLength={300} autoComplete="street-address" defaultValue={customer?.address ?? ''} className={control} />
          </div>
          <div>
            <label htmlFor="co-needed" className="text-sm font-semibold">
              {checkout.neededAt}
            </label>
            <input id="co-needed" name="neededAt" type="datetime-local" min={earliest} aria-describedby="co-needed-hint" className={control} />
            <p id="co-needed-hint" className="mt-1 text-xs text-cocoa/75">
              {checkout.neededAtHint}
            </p>
          </div>
        </div>
        <div>
          <label htmlFor="co-note" className="text-sm font-semibold">
            {checkout.note}
          </label>
          <textarea id="co-note" name="note" rows={3} maxLength={500} className={control} />
        </div>
        <p className="text-sm text-cocoa/75">{labels.note}</p>
        <div aria-live="polite">
          {error && (
            <p role="alert" className="rounded-lg bg-berry/10 px-4 py-2 text-sm text-berry">
              {error}
            </p>
          )}
        </div>
        <button type="submit" disabled={pending} className="rounded-full bg-cocoa px-6 py-2.5 text-sm font-semibold text-cream hover:bg-caramel-dark disabled:opacity-60">
          {pending ? checkout.placing : checkout.place}
        </button>
      </form>

      <div className="space-y-2">
        <p className="text-sm text-cocoa/75">{checkout.orDirect}</p>
        <div className="flex flex-wrap gap-3">
          {contact.zalo && (
            <button type="button" onClick={() => copyAndOpenZalo(message)} className={btn}>
              {copied ? labels.copied : labels.copyZalo}
            </button>
          )}
          {contact.phoneHref && (
            <a href={contact.phoneHref} className={btn}>
              {labels.call}
            </a>
          )}
          {contact.email && (
            <a href={`mailto:${contact.email}?subject=${encodeURIComponent(order.subject)}&body=${encodeURIComponent(message)}`} className={btn}>
              {labels.email}
            </a>
          )}
          <button type="button" onClick={clear} className="px-3 py-2 text-sm text-cocoa/75 underline">
            {labels.clear}
          </button>
        </div>
      </div>
    </div>
  );
}
