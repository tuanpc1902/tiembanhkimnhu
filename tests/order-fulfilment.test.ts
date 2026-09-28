import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { saveCategory } from '@/lib/content/categories';
import { saveMenuItem } from '@/lib/content/menu';
import { registerCustomer, resetCustomerLimiters } from '@/lib/customer/accounts';
import {
  cancelOrderWithPhone,
  cancelOwnOrder,
  getOrderWithItems,
  normalizePhone,
  placeOrder,
  resetOrderLimiter,
  setOrderStatus,
  trackOrder,
  type PlaceOrderInput,
} from '@/lib/orders';

let cake: number;
const NOW = Date.UTC(2026, 8, 26, 3, 0); // 26 Sep 2026, 10:00 in Vietnam

const order = (over: Partial<PlaceOrderInput> = {}): PlaceOrderInput => ({
  lines: [{ id: cake, qty: 1 }],
  name: 'Chị Lan',
  phone: '0912 345 678',
  address: '',
  note: '',
  locale: 'vi',
  ...over,
});
const codeOf = (input: PlaceOrderInput): string | undefined => {
  try {
    placeOrder(input, NOW, 'ip-x');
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
  const cat = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh' }, en: { name: '' } } });
  cake = saveMenuItem({
    categoryId: cat, price: 135000, image: null, isAvailable: true, isFeatured: false,
    text: { vi: { name: 'Tiramisu', description: '' }, en: { name: '', description: '' } },
  });
});

describe('pickup or delivery, and when the cake is needed', () => {
  it('defaults to pickup with no date, and stores what the customer chose', () => {
    expect(getOrderWithItems(placeOrder(order(), NOW, 'ip-a').id)).toMatchObject({ fulfilment: 'pickup', neededAt: null });
    const r = placeOrder(order({ fulfilment: 'delivery', address: '30A Nguyễn Thái Học', neededAt: '2026-09-28T15:30' }), NOW, 'ip-b');
    // 15:30 in Vietnam is 08:30 UTC
    expect(getOrderWithItems(r.id)).toMatchObject({ fulfilment: 'delivery', neededAt: Date.UTC(2026, 8, 28, 8, 30) });
  });

  it('needs an address for delivery, but not for pickup', () => {
    expect(codeOf(order({ fulfilment: 'delivery', address: '   ' }))).toBe('address');
    expect(codeOf(order({ fulfilment: 'pickup', address: '' }))).toBeUndefined();
  });

  it('refuses an unknown way of receiving the order', () => {
    expect(codeOf(order({ fulfilment: 'drone' }))).toBe('fulfilment');
  });

  it('refuses a date that is malformed, already past, or more than a year away', () => {
    expect(codeOf(order({ neededAt: 'tomorrow' }))).toBe('date');
    expect(codeOf(order({ neededAt: '2026-02-30T10:00' }))).toBe('date');
    expect(codeOf(order({ neededAt: '2026-09-25T10:00' }))).toBe('date'); // yesterday
    expect(codeOf(order({ neededAt: '2026-09-26T09:00' }))).toBe('date'); // an hour ago
    expect(codeOf(order({ neededAt: '2027-10-01T10:00' }))).toBe('date');
    expect(codeOf(order({ neededAt: '2026-09-26T10:30' }))).toBeUndefined();
    expect(codeOf(order({ neededAt: '  ' }))).toBeUndefined(); // blank = not given
  });
});

describe('phone numbers compare by their digits', () => {
  it('ignores spaces, punctuation and the +84 prefix', () => {
    expect(normalizePhone('0912 345 678')).toBe('0912345678');
    expect(normalizePhone('+84 912-345-678')).toBe('0912345678');
    expect(normalizePhone('(0912) 345.678')).toBe('0912345678');
    expect(normalizePhone('')).toBe('');
  });
});

describe('trackOrder (guest look-up by code and phone)', () => {
  it('returns the order only when the code and the phone both match', () => {
    const r = placeOrder(order(), NOW, 'ip-a');
    expect(trackOrder(r.code, '0912345678', 't-1')?.code).toBe(r.code);
    expect(trackOrder(r.code.toLowerCase(), '+84 912 345 678', 't-2')?.id).toBe(r.id);
    expect(trackOrder(r.code, '0999999999', 't-3')).toBeNull();
    expect(trackOrder('KN-999999', '0912345678', 't-4')).toBeNull();
    expect(trackOrder(r.code, '', 't-5')).toBeNull();
  });

  it('is rate-limited so codes and phones cannot be guessed', () => {
    for (let i = 0; i < 10; i++) trackOrder('KN-000001', '0900000000', 'guesser');
    let code: string | undefined;
    try {
      trackOrder('KN-000001', '0900000000', 'guesser');
    } catch (e) {
      code = (e as ValidationError).code;
    }
    expect(code).toBe('limited');
    expect(trackOrder('KN-000001', '0900000000', 'someone-else')).toBeNull();
  });
});

describe('cancelling an order', () => {
  it('lets a signed-in shopper cancel their own order while it is still new', async () => {
    const c = await registerCustomer({ email: 'lan@example.com', name: 'Lan', phone: '', password: 'a-long-password' }, NOW, 'r-1');
    const mine = placeOrder(order({ customerId: c }), NOW, 'ip-a');
    const other = placeOrder(order(), NOW, 'ip-b');
    expect(() => cancelOwnOrder(other.id, c)).toThrow(ValidationError); // not theirs
    expect(getOrderWithItems(other.id)!.status).toBe('new');
    cancelOwnOrder(mine.id, c);
    expect(getOrderWithItems(mine.id)!.status).toBe('cancelled');
  });

  it('is refused once the shop has confirmed the order', async () => {
    const c = await registerCustomer({ email: 'lan@example.com', name: 'Lan', phone: '', password: 'a-long-password' }, NOW, 'r-1');
    const mine = placeOrder(order({ customerId: c }), NOW, 'ip-a');
    setOrderStatus(mine.id, 'confirmed');
    let code: string | undefined;
    try {
      cancelOwnOrder(mine.id, c);
    } catch (e) {
      code = (e as ValidationError).code;
    }
    expect(code).toBe('notCancellable');
    expect(getOrderWithItems(mine.id)!.status).toBe('confirmed');
  });

  it('lets a guest cancel with the code and phone, and only while the order is new', () => {
    const r = placeOrder(order(), NOW, 'ip-a');
    expect(() => cancelOrderWithPhone(r.code, '0999999999', 'g-1')).toThrow(ValidationError);
    expect(getOrderWithItems(r.id)!.status).toBe('new');
    cancelOrderWithPhone(r.code, '0912 345 678', 'g-2');
    expect(getOrderWithItems(r.id)!.status).toBe('cancelled');
    expect(() => cancelOrderWithPhone(r.code, '0912345678', 'g-3')).toThrow(ValidationError); // already cancelled
  });
});
