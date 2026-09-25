'use client';

import Link from 'next/link';
import { useState } from 'react';
import { basketTotal, orderMessage, MAX_LINE_QTY, type OrderLabels } from '@/lib/basket';
import type { Locale } from '@/lib/i18n/locales';
import { formatPrice } from '@/lib/site';
import { useBasket } from './useBasket';

type Props = {
  locale: Locale;
  menuHref: string;
  contact: { phoneHref: string | null; zalo: string; email: string };
  order: OrderLabels & { subject: string };
  labels: Record<'empty' | 'browse' | 'qty' | 'remove' | 'total' | 'unpriced' | 'note' | 'copyZalo' | 'copied' | 'call' | 'email' | 'clear' | 'hint', string>;
};

const btn = 'rounded-full border border-cocoa/30 px-5 py-2 text-sm font-semibold hover:bg-butter';

export function BasketView({ locale, menuHref, contact, order, labels }: Props) {
  const { lines, setQty, remove, clear } = useBasket();
  const [copied, setCopied] = useState(false);
  const money = (n: number) => formatPrice(n, locale) ?? '';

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

  async function copyAndOpenZalo() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
    } catch {
      window.prompt(labels.copyZalo, message);
    }
    if (contact.zalo) window.open(contact.zalo, '_blank', 'noopener,noreferrer');
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-cocoa/75">{labels.hint}</p>
      <ul className="divide-y divide-cocoa/10 rounded-2xl border border-cocoa/10 bg-white">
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
      <p className="text-sm text-cocoa/75">{labels.note}</p>
      <div className="flex flex-wrap gap-3">
        {contact.zalo && (
          <button type="button" onClick={copyAndOpenZalo} className="rounded-full bg-cocoa px-5 py-2 text-sm font-semibold text-cream hover:bg-caramel-dark">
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
  );
}
