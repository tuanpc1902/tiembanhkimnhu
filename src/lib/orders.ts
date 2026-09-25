import { desc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { orderItems, orders, ORDER_STATUSES, type OrderStatus } from '@/db/schema';
import { createRateLimiter } from '@/lib/auth/rate-limit';
import { listMenuItems } from '@/lib/content/menu';
import { ValidationError } from '@/lib/content/translations';
import { DEFAULT_LOCALE, isLocale } from '@/lib/i18n/locales';
import { MAX_LINE_QTY } from '@/lib/basket';
import { PHONE_RE } from '@/lib/customer/accounts';

export type OrderLineInput = { id: number; qty: number };
export type PlaceOrderInput = {
  lines: OrderLineInput[];
  name: string;
  phone: string;
  address: string;
  note: string;
  locale: string;
  customerId?: number | null;
};
export type PlacedOrder = { id: number; code: string; total: number; hasUnpriced: boolean };

const MAX_LINES = 50;
let limiter = createRateLimiter({ max: 10, windowMs: 60 * 60 * 1000 });
export function resetOrderLimiter(): void {
  limiter = createRateLimiter({ max: 10, windowMs: 60 * 60 * 1000 });
}

/**
 * Records an order request. Everything that matters is decided here, not by the browser: items must be on the menu and
 * available, prices are read from the database, quantities are bounded. Errors carry a `code` (name, phone, address, note,
 * empty, lines, unavailable, limited) for the form to translate. The shop still confirms price and pickup with the customer.
 */
export function placeOrder(input: PlaceOrderInput, now = Date.now(), ip = 'unknown'): PlacedOrder {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const address = input.address.trim();
  const note = input.note.trim();
  if (!name || name.length > 100) throw new ValidationError('Hãy nhập tên người nhận.', 'name');
  if (!PHONE_RE.test(phone)) throw new ValidationError('Hãy nhập số điện thoại hợp lệ.', 'phone');
  if (address.length > 300) throw new ValidationError('Địa chỉ tối đa 300 ký tự.', 'address');
  if (note.length > 500) throw new ValidationError('Ghi chú tối đa 500 ký tự.', 'note');
  if (input.lines.length === 0) throw new ValidationError('Giỏ đặt hàng đang trống.', 'empty');
  if (input.lines.length > MAX_LINES) throw new ValidationError('Quá nhiều món trong một đơn.', 'lines');

  // one line per item, quantities added up
  const wanted = new Map<number, number>();
  for (const l of input.lines) {
    if (!Number.isInteger(l.id) || l.id <= 0 || !Number.isInteger(l.qty) || l.qty < 1 || l.qty > MAX_LINE_QTY) {
      throw new ValidationError('Số lượng không hợp lệ.', 'lines');
    }
    wanted.set(l.id, Math.min(MAX_LINE_QTY, (wanted.get(l.id) ?? 0) + l.qty));
  }
  const menu = new Map(listMenuItems('vi').map((i) => [i.id, i])); // available items of visible categories only
  const lines = [...wanted].map(([id, qty]) => ({ item: menu.get(id), qty }));
  if (lines.some((l) => !l.item)) throw new ValidationError('Có món không còn bán.', 'unavailable');

  if (!limiter.attempt(ip)) throw new ValidationError('Bạn đã đặt quá nhiều đơn. Vui lòng thử lại sau hoặc gọi điện cho tiệm.', 'limited');

  const total = lines.reduce((sum, l) => sum + l.item!.price * l.qty, 0);
  const hasUnpriced = lines.some((l) => l.item!.price <= 0);
  return getDb().transaction((tx) => {
    const id = tx
      .insert(orders)
      .values({
        code: `pending-${now}-${Math.random().toString(36).slice(2)}`, // replaced below, once the id is known
        customerId: input.customerId ?? null,
        name, phone, address, note, total, hasUnpriced,
        locale: isLocale(input.locale) ? input.locale : DEFAULT_LOCALE,
        createdAt: now,
      })
      .returning({ id: orders.id })
      .get().id;
    const code = `KN-${String(id).padStart(6, '0')}`;
    tx.update(orders).set({ code }).where(eq(orders.id, id)).run();
    tx.insert(orderItems).values(lines.map((l) => ({ orderId: id, menuItemId: l.item!.id, name: l.item!.name, price: l.item!.price, qty: l.qty }))).run();
    return { id, code, total, hasUnpriced };
  });
}

export type OrderRow = typeof orders.$inferSelect;
export type OrderWithItems = OrderRow & { items: Array<typeof orderItems.$inferSelect> };

function withItems(rows: OrderRow[]): OrderWithItems[] {
  if (rows.length === 0) return [];
  const ids = new Set(rows.map((r) => r.id));
  const items = getDb().select().from(orderItems).orderBy(orderItems.id).all().filter((i) => ids.has(i.orderId));
  return rows.map((r) => ({ ...r, items: items.filter((i) => i.orderId === r.id) }));
}

export function getOrderWithItems(id: number): OrderWithItems | undefined {
  const row = getDb().select().from(orders).where(eq(orders.id, id)).get();
  return row ? withItems([row])[0] : undefined;
}

export function listCustomerOrders(customerId: number): OrderWithItems[] {
  return withItems(getDb().select().from(orders).where(eq(orders.customerId, customerId)).orderBy(desc(orders.createdAt), desc(orders.id)).all());
}

export function listOrders(opts: { status?: OrderStatus; limit?: number; offset?: number } = {}): OrderWithItems[] {
  const q = getDb().select().from(orders);
  const filtered = opts.status ? q.where(eq(orders.status, opts.status)) : q;
  const ordered = filtered.orderBy(desc(orders.createdAt), desc(orders.id));
  return withItems(opts.limit ? ordered.limit(opts.limit).offset(opts.offset ?? 0).all() : ordered.all());
}

export function countOrders(status?: OrderStatus): number {
  const q = getDb().select({ n: sql<number>`count(*)` }).from(orders);
  return (status ? q.where(eq(orders.status, status)) : q).get()?.n ?? 0;
}

export const countNewOrders = (): number => countOrders('new');

export function setOrderStatus(id: number, status: OrderStatus): void {
  if (!ORDER_STATUSES.includes(status)) throw new ValidationError('Trạng thái không hợp lệ.', 'status');
  getDb().update(orders).set({ status }).where(eq(orders.id, id)).run();
}
