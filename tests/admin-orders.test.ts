import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { saveCategory } from '@/lib/content/categories';
import { saveMenuItem } from '@/lib/content/menu';
import { ordersToCsv } from '@/lib/orders-csv';
import { getOrderWithItems, listOrders, placeOrder, resetOrderLimiter, setOrderStatus, setStaffNote } from '@/lib/orders';

let cake: number;
const NOW = Date.UTC(2026, 8, 26, 3, 0); // 26 Sep 2026, 10:00 in Vietnam
const BOM = String.fromCharCode(0xfeff);

const place = (over: Record<string, unknown> = {}) =>
  placeOrder({ lines: [{ id: cake, qty: 1 }], name: 'Chị Lan', phone: '0912345678', address: '', note: '', locale: 'vi', ...over }, NOW, `ip-${Math.random()}`);

beforeEach(() => {
  resetDbForTests();
  resetOrderLimiter();
  const cat = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh' }, en: { name: '' } } });
  cake = saveMenuItem({
    categoryId: cat, price: 135000, image: null, isAvailable: true, isFeatured: false,
    text: { vi: { name: 'Tiramisu', description: '' }, en: { name: '', description: '' } },
  });
});

describe('the baking list (open orders, soonest first)', () => {
  it('lists only new and confirmed orders, by the date they are needed, undated ones last', () => {
    const later = place({ neededAt: '2026-10-05T09:00', name: 'Later' });
    const undated = place({ name: 'Undated' });
    const soon = place({ neededAt: '2026-09-27T08:00', name: 'Soon' });
    const done = place({ neededAt: '2026-09-26T12:00', name: 'Done' });
    const cancelled = place({ neededAt: '2026-09-26T13:00', name: 'Cancelled' });
    setOrderStatus(done.id, 'done');
    setOrderStatus(cancelled.id, 'cancelled');
    setOrderStatus(soon.id, 'confirmed');
    expect(listOrders({ upcoming: true }).map((o) => o.name)).toEqual(['Soon', 'Later', 'Undated']);
    expect([later.id, undated.id].every((id) => getOrderWithItems(id)!.status === 'new')).toBe(true);
  });
});

describe('the shop’s private note on an order', () => {
  it('is saved trimmed, can be cleared, and has a length limit', () => {
    const o = place();
    setStaffNote(o.id, '  Đã cọc 200k  ');
    expect(getOrderWithItems(o.id)!.staffNote).toBe('Đã cọc 200k');
    setStaffNote(o.id, '');
    expect(getOrderWithItems(o.id)!.staffNote).toBe('');
    expect(() => setStaffNote(o.id, 'x'.repeat(1001))).toThrow(ValidationError);
  });
});

describe('CSV export', () => {
  it('starts with a byte-order mark so Excel reads Vietnamese correctly, and has one header row', () => {
    const csv = ordersToCsv([]);
    expect(csv.startsWith(BOM)).toBe(true);
    expect(csv.slice(1).split('\r\n').filter(Boolean)).toHaveLength(1);
  });

  it('writes one row per order with the items, times in Vietnam time, and quotes commas, quotes and line breaks', () => {
    const o = place({ address: '30A, Nguyễn Thái Học', note: 'Ghi "Chúc mừng"\nsinh nhật', neededAt: '2026-09-28T15:30', fulfilment: 'delivery', lines: [{ id: cake, qty: 2 }] });
    setStaffNote(o.id, 'đã gọi');
    const rows = ordersToCsv(listOrders()).slice(1).split('\r\n');
    expect(rows[0]).toContain('Mã đơn');
    const body = rows.slice(1).join('\r\n');
    expect(body).toContain(o.code);
    expect(body).toContain('2026-09-26 10:00');
    expect(body).toContain('2026-09-28 15:30');
    expect(body).toContain('"30A, Nguyễn Thái Học"');
    expect(body).toContain('"Ghi ""Chúc mừng""\nsinh nhật"');
    expect(body).toContain('2 x Tiramisu');
    expect(body).toContain('270000');
    expect(body).toContain('đã gọi');
  });

  it('defuses spreadsheet formulas typed into a name or note', () => {
    place({ name: '=HYPERLINK("http://evil.example")', note: '@SUM(A1)' });
    const csv = ordersToCsv(listOrders());
    expect(csv).toContain(`"'=HYPERLINK(""http://evil.example"")"`);
    expect(csv).toContain(`'@SUM(A1)`);
    expect(csv).not.toMatch(/(^|,)"?=HYPERLINK/m);
  });
});

describe('orders of one shopper', () => {
  it('can be listed and counted by customer, with or without a status', async () => {
    const { registerCustomer, resetCustomerLimiters } = await import('@/lib/customer/accounts');
    const { countOrders } = await import('@/lib/orders');
    resetCustomerLimiters();
    const lan = await registerCustomer({ email: 'lan@example.com', name: 'Lan', phone: '', password: 'mat-khau-dai-1' }, NOW, 'r-1');
    const mine = place({ customerId: lan, name: 'Mine 1' });
    place({ customerId: lan, name: 'Mine 2' });
    place({ name: 'Guest' });
    setOrderStatus(mine.id, 'done');
    expect(listOrders({ customerId: lan }).map((o) => o.name).sort()).toEqual(['Mine 1', 'Mine 2']);
    expect(countOrders(undefined, lan)).toBe(2);
    expect(countOrders('done', lan)).toBe(1);
    expect(countOrders(undefined)).toBe(3);
  });
});
