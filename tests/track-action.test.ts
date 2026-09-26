import { describe, it, expect, beforeEach, vi } from 'vitest';

vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.9' }) }));

import { resetDbForTests } from '@/db/client';
import { saveCategory } from '@/lib/content/categories';
import { saveMenuItem } from '@/lib/content/menu';
import { placeOrder, resetOrderLimiter, setStaffNote } from '@/lib/orders';
import { cancelTrackedOrderAction, trackOrderAction } from '@/app/[locale]/track/actions';

let code: string;
let id: number;

beforeEach(() => {
  resetDbForTests();
  resetOrderLimiter();
  const cat = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh' }, en: { name: '' } } });
  const cake = saveMenuItem({
    categoryId: cat, price: 135000, image: null, isAvailable: true, isFeatured: false,
    text: { vi: { name: 'Tiramisu', description: '' }, en: { name: '', description: '' } },
  });
  const placed = placeOrder({ lines: [{ id: cake, qty: 1 }], name: 'Chị Lan', phone: '0912345678', address: '1 Đường A', note: 'ghi chú của khách', locale: 'vi' }, Date.now(), 'ip-1');
  code = placed.code;
  id = placed.id;
  setStaffNote(id, 'ghi chú nội bộ');
});

describe('trackOrderAction', () => {
  it('shows a guest their order status and items, and nothing the shop keeps private', async () => {
    const r = await trackOrderAction({ locale: 'vi', code, phone: '0912 345 678' });
    expect(r.ok).toBe(true);
    const json = JSON.stringify(r);
    expect(json).toContain('Tiramisu');
    for (const secret of ['ghi chú nội bộ', 'staffNote', '1 Đường A', '0912345678', 'customerId']) expect(json).not.toContain(secret);
  });

  it('answers a wrong phone and an unknown code with the same message', async () => {
    const wrongPhone = await trackOrderAction({ locale: 'vi', code, phone: '0999999999' });
    const unknown = await trackOrderAction({ locale: 'vi', code: 'KN-999999', phone: '0912345678' });
    expect(wrongPhone).toEqual(unknown);
    expect(wrongPhone.ok).toBe(false);
  });

  it('copes with a malformed payload', async () => {
    for (const bad of [null, undefined, 'x', 5, [], { code: 5, phone: {} }]) {
      expect((await trackOrderAction(bad)).ok).toBe(false);
    }
  });

  it('answers in the language of the visitor', async () => {
    const en = await trackOrderAction({ locale: 'en', code: 'KN-999999', phone: '0912345678' });
    expect(en).toEqual({ ok: false, error: expect.stringContaining('No order matches') });
  });
});

describe('cancelTrackedOrderAction', () => {
  it('cancels a new order for whoever knows the code and phone, then refuses a second time', async () => {
    expect(await cancelTrackedOrderAction({ locale: 'vi', code, phone: '0912345678' })).toEqual({ ok: true });
    const again = await cancelTrackedOrderAction({ locale: 'vi', code, phone: '0912345678' });
    expect(again.ok).toBe(false);
  });

  it('refuses a wrong phone', async () => {
    expect((await cancelTrackedOrderAction({ locale: 'vi', code, phone: '0999999999' })).ok).toBe(false);
  });
});
