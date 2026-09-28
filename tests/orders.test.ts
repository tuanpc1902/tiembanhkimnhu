import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { saveCategory } from '@/lib/content/categories';
import { saveMenuItem } from '@/lib/content/menu';
import { registerCustomer, resetCustomerLimiters } from '@/lib/customer/accounts';
import { countNewOrders, countOrders, getOrderWithItems, listCustomerOrders, listOrders, placeOrder, resetOrderLimiter, setOrderStatus, type PlaceOrderInput } from '@/lib/orders';
import { listFavouriteItems, listFavouriteIds, toggleFavourite } from '@/lib/customer/favourites';

let cake: number;
let bento: number;
let free: number;
let soldOut: number;
let hiddenItem: number;

const item = (vi: string, over: { price?: number; categoryId?: number; isAvailable?: boolean } = {}) =>
  saveMenuItem({
    categoryId: over.categoryId ?? cat,
    price: over.price ?? 100000,
    image: null,
    isAvailable: over.isAvailable ?? true,
    isFeatured: false,
    text: { vi: { name: vi, description: '' }, en: { name: '', description: '' } },
  });
let cat: number;

const order = (over: Partial<PlaceOrderInput> = {}): PlaceOrderInput => ({
  lines: [{ id: cake, qty: 2 }],
  name: 'Chị Lan',
  phone: '0912 345 678',
  address: '',
  note: '',
  locale: 'vi',
  ...over,
});
const codeOf = (input: PlaceOrderInput): string | undefined => {
  try {
    placeOrder(input, 1000, 'ip-x');
  } catch (e) {
    expect(e).toBeInstanceOf(ValidationError);
    return (e as ValidationError).code;
  }
  return undefined;
};

beforeEach(() => {
  resetDbForTests();
  resetOrderLimiter();
  resetCustomerLimiters();
  cat = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh' }, en: { name: '' } } });
  const hidden = saveCategory({ parentId: null, isSeasonal: false, isActive: false, name: { vi: { name: 'Ẩn' }, en: { name: '' } } });
  cake = item('Tiramisu', { price: 135000 });
  bento = item('Bento', { price: 250000 });
  free = item('Bánh theo yêu cầu', { price: 0 });
  soldOut = item('Hết hàng', { isAvailable: false });
  hiddenItem = item('Món ẩn', { categoryId: hidden });
});

describe('placeOrder', () => {
  it('stores the order with server-side prices, a code, and a total; the client never sends a price', () => {
    const r = placeOrder(order({ lines: [{ id: cake, qty: 2 }, { id: bento, qty: 1 }], address: '  30A Nguyễn Thái Học  ', note: 'Ghi chữ Chúc mừng' }), 5000, 'ip-a');
    expect(r).toMatchObject({ total: 2 * 135000 + 250000, hasUnpriced: false });
    expect(r.code).toBe(`KN-${String(r.id).padStart(6, '0')}`);
    const o = getOrderWithItems(r.id)!;
    expect(o).toMatchObject({ name: 'Chị Lan', phone: '0912 345 678', address: '30A Nguyễn Thái Học', note: 'Ghi chữ Chúc mừng', status: 'new', customerId: null, createdAt: 5000 });
    expect(o.items.map((i) => [i.name, i.price, i.qty])).toEqual([['Tiramisu', 135000, 2], ['Bento', 250000, 1]]);
  });

  it('merges repeated lines and marks orders that include "contact for price" items', () => {
    const r = placeOrder(order({ lines: [{ id: cake, qty: 1 }, { id: cake, qty: 2 }, { id: free, qty: 1 }] }), 1000, 'ip-b');
    expect(r).toMatchObject({ total: 3 * 135000, hasUnpriced: true });
    expect(getOrderWithItems(r.id)!.items).toHaveLength(2);
  });

  it('needs a name, a phone number and sensible lines, reporting codes the form can translate', () => {
    expect(codeOf(order({ name: ' ' }))).toBe('name');
    expect(codeOf(order({ phone: '' }))).toBe('phone');
    expect(codeOf(order({ phone: 'abc' }))).toBe('phone');
    expect(codeOf(order({ address: 'x'.repeat(301) }))).toBe('address');
    expect(codeOf(order({ note: 'x'.repeat(501) }))).toBe('note');
    expect(codeOf(order({ lines: [] }))).toBe('empty');
    expect(codeOf(order({ lines: [{ id: cake, qty: 0 }] }))).toBe('lines');
    expect(codeOf(order({ lines: [{ id: cake, qty: 100 }] }))).toBe('lines');
    expect(codeOf(order({ lines: [{ id: cake, qty: 1.5 }] }))).toBe('lines');
    expect(codeOf(order({ lines: [{ id: -1, qty: 1 }] }))).toBe('lines');
    expect(codeOf(order({ lines: Array.from({ length: 51 }, (_, i) => ({ id: i + 1, qty: 1 })) }))).toBe('lines');
  });

  it('refuses items that are unknown, sold out or in a hidden category, without saving anything', () => {
    for (const id of [999, soldOut, hiddenItem]) expect(codeOf(order({ lines: [{ id: cake, qty: 1 }, { id, qty: 1 }] }))).toBe('unavailable');
    expect(countOrders()).toBe(0);
  });

  it('links the order to the signed-in customer, and lists it in their history newest first', async () => {
    const id = await registerCustomer({ email: 'lan@example.com', name: 'Lan', phone: '', password: 'mat-khau-dai-1' });
    const a = placeOrder(order({ customerId: id }), 1000, 'ip-c');
    const b = placeOrder(order({ customerId: id }), 2000, 'ip-c');
    placeOrder(order(), 3000, 'ip-c'); // a guest order is not in anyone's history
    expect(listCustomerOrders(id).map((o) => o.id)).toEqual([b.id, a.id]);
    expect(listCustomerOrders(id)[0].items).toHaveLength(1);
  });

  it('limits orders per address per hour', () => {
    for (let i = 0; i < 10; i++) placeOrder(order(), 1000, 'ip-d');
    expect(() => placeOrder(order(), 1000, 'ip-d')).toThrow(ValidationError);
    expect(() => placeOrder(order(), 1000, 'ip-e')).not.toThrow();
  });
});

describe('admin order list', () => {
  it('lists newest first, filters and counts by status, and changes status', () => {
    const a = placeOrder(order(), 1000, 'ip-f');
    const b = placeOrder(order(), 2000, 'ip-f');
    const c = placeOrder(order(), 3000, 'ip-f');
    setOrderStatus(b.id, 'confirmed');
    setOrderStatus(c.id, 'cancelled');
    expect(listOrders({}).map((o) => o.id)).toEqual([c.id, b.id, a.id]);
    expect(listOrders({ status: 'confirmed' }).map((o) => o.id)).toEqual([b.id]);
    expect(countOrders()).toBe(3);
    expect(countOrders('cancelled')).toBe(1);
    expect(countNewOrders()).toBe(1);
    expect(listOrders({ limit: 1, offset: 1 }).map((o) => o.id)).toEqual([b.id]);
    expect(() => setOrderStatus(a.id, 'shipped' as never)).toThrow(ValidationError);
  });
});

describe('favourites', () => {
  it('toggles an item on and off for one customer only, and lists only items still on the menu', async () => {
    const lan = await registerCustomer({ email: 'lan@example.com', name: 'Lan', phone: '', password: 'mat-khau-dai-1' });
    const mai = await registerCustomer({ email: 'mai@example.com', name: 'Mai', phone: '', password: 'mat-khau-dai-1' });
    expect(toggleFavourite(lan, cake)).toBe(true);
    expect(toggleFavourite(lan, bento)).toBe(true);
    expect(listFavouriteIds(lan).sort()).toEqual([cake, bento].sort());
    expect(listFavouriteIds(mai)).toEqual([]);
    expect(toggleFavourite(lan, cake)).toBe(false);
    expect(listFavouriteItems(lan, 'vi').map((i) => i.name)).toEqual(['Bento']);
  });

  it('refuses unknown items and keeps sold-out ones in the list', async () => {
    const lan = await registerCustomer({ email: 'lan@example.com', name: 'Lan', phone: '', password: 'mat-khau-dai-1' });
    expect(() => toggleFavourite(lan, 999)).toThrow(ValidationError);
    toggleFavourite(lan, soldOut);
    expect(listFavouriteItems(lan, 'vi').map((i) => i.name)).toEqual(['Hết hàng']); // still shown: it may come back
  });
});
