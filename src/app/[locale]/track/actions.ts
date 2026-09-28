'use server';

import { headers } from 'next/headers';
import { clientIp } from '@/lib/client-ip';
import { ValidationError } from '@/lib/content/translations';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/locales';
import { makeT } from '@/lib/i18n/ui-strings';
import { cancelOrderWithPhone, trackOrder } from '@/lib/orders';
import type { OrderStatus, Fulfilment } from '@/db/schema';

/** What a guest may see about their own order: no address, no note, nothing the shop wrote. */
export type TrackedOrder = {
  code: string;
  status: OrderStatus;
  fulfilment: Fulfilment;
  neededAt: number | null;
  createdAt: number;
  total: number;
  hasUnpriced: boolean;
  items: Array<{ name: string; qty: number; price: number }>;
};
export type TrackResult = { ok: true; order: TrackedOrder } | { ok: false; error: string };
export type CancelResult = { ok: true } | { ok: false; error: string };

function read(payload: unknown) {
  const p = (typeof payload === 'object' && payload !== null ? payload : {}) as Record<string, unknown>;
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
  const locale = typeof p.locale === 'string' && isLocale(p.locale) ? p.locale : DEFAULT_LOCALE;
  return { locale, t: makeT(locale), code: text(p.code, 40), phone: text(p.phone, 40) };
}

export async function trackOrderAction(payload: unknown): Promise<TrackResult> {
  const { t, code, phone } = read(payload);
  try {
    const o = trackOrder(code, phone, clientIp(await headers()));
    if (!o) return { ok: false, error: t('track.notFound') };
    return {
      ok: true,
      order: {
        code: o.code, status: o.status, fulfilment: o.fulfilment, neededAt: o.neededAt, createdAt: o.createdAt, total: o.total, hasUnpriced: o.hasUnpriced,
        items: o.items.map((i) => ({ name: i.name, qty: i.qty, price: i.price })),
      },
    };
  } catch (e) {
    if (e instanceof ValidationError && e.code === 'limited') return { ok: false, error: t('track.limited') };
    return { ok: false, error: t('track.generic') };
  }
}

export async function cancelTrackedOrderAction(payload: unknown): Promise<CancelResult> {
  const { t, code, phone } = read(payload);
  try {
    cancelOrderWithPhone(code, phone, clientIp(await headers()));
    return { ok: true };
  } catch (e) {
    if (e instanceof ValidationError) {
      if (e.code === 'notCancellable') return { ok: false, error: t('track.notCancellable') };
      if (e.code === 'notFound') return { ok: false, error: t('track.notFound') };
      if (e.code === 'limited') return { ok: false, error: t('track.limited') };
    }
    return { ok: false, error: t('track.generic') };
  }
}
