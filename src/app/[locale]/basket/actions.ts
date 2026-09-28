'use server';

import { headers } from 'next/headers';
import { clientIp } from '@/lib/client-ip';
import { getCurrentCustomer } from '@/lib/customer/current';
import { ValidationError } from '@/lib/content/translations';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { placeOrder } from '@/lib/orders';

export type PlaceOrderResult =
  | { ok: true; code: string; total: number; hasUnpriced: boolean; signedIn: boolean }
  | { ok: false; error: string };

const CODES = new Set(['name', 'phone', 'address', 'note', 'empty', 'lines', 'unavailable', 'fulfilment', 'date', 'limited']);

/**
 * Sends the basket as an order request, with or without an account. The payload comes straight from the browser, so its
 * shape is checked here and prices are never taken from it: `placeOrder` reads them from the database.
 */
export async function placeOrderAction(payload: unknown): Promise<PlaceOrderResult> {
  const p = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>;
  const locale = typeof p.locale === 'string' && isLocale(p.locale) ? p.locale : DEFAULT_LOCALE;
  const t = makeT(locale);
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
  const lines = Array.isArray(p.lines)
    ? p.lines.slice(0, 200).map((l) => {
        const o = (typeof l === 'object' && l !== null ? l : {}) as Record<string, unknown>;
        return { id: typeof o.id === 'number' ? o.id : NaN, qty: typeof o.qty === 'number' ? o.qty : NaN };
      })
    : [];

  const customer = await getCurrentCustomer();
  try {
    const placed = placeOrder(
      {
        lines,
        name: text(p.name, 200),
        phone: text(p.phone, 50),
        address: text(p.address, 1000),
        fulfilment: text(p.fulfilment, 20),
        neededAt: text(p.neededAt, 40),
        note: text(p.note, 2000),
        locale,
        customerId: customer?.customerId ?? null,
      },
      Date.now(),
      clientIp(await headers()),
    );
    return { ok: true, code: placed.code, total: placed.total, hasUnpriced: placed.hasUnpriced, signedIn: !!customer };
  } catch (e) {
    if (e instanceof ValidationError && e.code && CODES.has(e.code)) return { ok: false, error: t(`checkout.error.${e.code}`) };
    return { ok: false, error: t('checkout.error.generic') };
  }
}
