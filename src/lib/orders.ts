import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { FULFILMENTS, orderItems, orders, ORDER_STATUSES, type Fulfilment, type OrderStatus } from '@/db/schema';
import { createRateLimiter } from '@/lib/auth/rate-limit';
import { listMenuItems } from '@/lib/content/menu';
import { ValidationError } from '@/lib/content/translations';
import { fromDatetimeLocal } from '@/lib/datetime';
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
  /** 'pickup' (default) or 'delivery'; delivery needs an address. */
  fulfilment?: string;
  /** When the cake is needed, as a `datetime-local` value in Vietnam time. Blank = not said. */
  neededAt?: string;
};
export type PlacedOrder = { id: number; code: string; total: number; hasUnpriced: boolean };

const MAX_LINES = 50;
const MAX_LEAD_MS = 365 * 24 * 60 * 60 * 1000;
const TRACK_WINDOW = 15 * 60 * 1000;
let trackLimiter = createRateLimiter({ max: 10, windowMs: TRACK_WINDOW });
let limiter = createRateLimiter({ max: 10, windowMs: 60 * 60 * 1000 });
export function resetOrderLimiter(): void {
  limiter = createRateLimiter({ max: 10, windowMs: 60 * 60 * 1000 });
  trackLimiter = createRateLimiter({ max: 10, windowMs: TRACK_WINDOW });
}

/** Digits only, with the +84 / 84 country prefix turned back into a leading 0, so "+84 912-345-678" equals "0912345678". */
export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('84') && digits.length >= 10 ? `0${digits.slice(2)}` : digits;
}

/**
 * Records an order request. Everything that matters is decided here, not by the browser: items must be on the menu and
 * available, prices are read from the database, quantities are bounded. Errors carry a `code` (name, phone, address, note,
 * empty, lines, unavailable, fulfilment, date, limited) for the form to translate. The shop still confirms price and pickup with the customer.
 */
export function placeOrder(input: PlaceOrderInput, now = Date.now(), ip = 'unknown'): PlacedOrder {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const address = input.address.trim();
  const note = input.note.trim();
  if (!name || name.length > 100) throw new ValidationError('Hãy nhập tên người nhận.', 'name');
  if (!PHONE_RE.test(phone)) throw new ValidationError('Hãy nhập số điện thoại hợp lệ.', 'phone');
  const fulfilment = input.fulfilment || 'pickup';
  if (!(FULFILMENTS as readonly string[]).includes(fulfilment)) throw new ValidationError('Cách nhận bánh không hợp lệ.', 'fulfilment');
  if (fulfilment === 'delivery' && !address) throw new ValidationError('Hãy nhập địa chỉ giao bánh.', 'address');
  let neededAt: number | null = null;
  try {
    neededAt = fromDatetimeLocal(input.neededAt ?? '');
  } catch {
    throw new ValidationError('Ngày giờ nhận bánh không hợp lệ.', 'date');
  }
  if (neededAt !== null && (neededAt < now || neededAt > now + MAX_LEAD_MS)) throw new ValidationError('Ngày giờ nhận bánh không hợp lệ.', 'date');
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
        fulfilment: fulfilment as Fulfilment,
        neededAt,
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

/**
 * Orders for the admin. `upcoming` is the baking list: only orders still to be made (new or confirmed), the ones needed
 * soonest first and those without a date last. Otherwise newest first, optionally of one status.
 */
export function listOrders(opts: { status?: OrderStatus; customerId?: number; upcoming?: boolean; limit?: number; offset?: number } = {}): OrderWithItems[] {
  const where = and(
    opts.upcoming ? inArray(orders.status, ['new', 'confirmed']) : opts.status ? eq(orders.status, opts.status) : undefined,
    opts.customerId === undefined ? undefined : eq(orders.customerId, opts.customerId),
  );
  const filtered = getDb().select().from(orders).where(where);
  const ordered = opts.upcoming
    ? filtered.orderBy(sql`${orders.neededAt} is null`, asc(orders.neededAt), asc(orders.createdAt), asc(orders.id))
    : filtered.orderBy(desc(orders.createdAt), desc(orders.id));
  return withItems(opts.limit ? ordered.limit(opts.limit).offset(opts.offset ?? 0).all() : ordered.all());
}

export function countUpcomingOrders(): number {
  return getDb().select({ n: sql<number>`count(*)` }).from(orders).where(inArray(orders.status, ['new', 'confirmed'])).get()?.n ?? 0;
}

const MAX_STAFF_NOTE = 1000;
/** The shop's private note on an order (deposit paid, called at 3pm…). Never shown to customers. */
export function setStaffNote(id: number, note: string): void {
  const text = note.trim();
  if (text.length > MAX_STAFF_NOTE) throw new ValidationError(`Ghi chú tối đa ${MAX_STAFF_NOTE} ký tự.`, 'note');
  getDb().update(orders).set({ staffNote: text }).where(eq(orders.id, id)).run();
}

export function countOrders(status?: OrderStatus, customerId?: number): number {
  const where = and(status ? eq(orders.status, status) : undefined, customerId === undefined ? undefined : eq(orders.customerId, customerId));
  return getDb().select({ n: sql<number>`count(*)` }).from(orders).where(where).get()?.n ?? 0;
}

export const countNewOrders = (): number => countOrders('new');

export function setOrderStatus(id: number, status: OrderStatus): void {
  if (!ORDER_STATUSES.includes(status)) throw new ValidationError('Trạng thái không hợp lệ.', 'status');
  getDb().update(orders).set({ status }).where(eq(orders.id, id)).run();
}

const byCodeAndPhone = (code: string, phone: string): OrderWithItems | null => {
  const wanted = normalizePhone(phone);
  if (!wanted) return null;
  const row = getDb().select().from(orders).where(eq(orders.code, code.trim().toUpperCase())).get();
  return row && normalizePhone(row.phone) === wanted ? withItems([row])[0] : null;
};

/**
 * Guest look-up: the order code plus the phone number it was placed with. A wrong code and a wrong phone look the same
 * (null), and attempts are limited per visitor so neither can be guessed.
 */
export function trackOrder(code: string, phone: string, ip: string): OrderWithItems | null {
  if (!trackLimiter.attempt(ip)) throw new ValidationError('Bạn đã tra cứu quá nhiều lần. Vui lòng thử lại sau hoặc gọi điện cho tiệm.', 'limited');
  return byCodeAndPhone(code, phone);
}

/** Only an order the shop has not looked at yet can be cancelled by the customer; after that they call the shop. */
function cancelIfNew(order: OrderRow): void {
  if (order.status !== 'new') throw new ValidationError('Đơn đã được tiệm xử lý, hãy gọi điện cho tiệm để huỷ.', 'notCancellable');
  getDb().update(orders).set({ status: 'cancelled' }).where(and(eq(orders.id, order.id), eq(orders.status, 'new'))).run();
}

export function cancelOwnOrder(orderId: number, customerId: number): void {
  const row = getDb().select().from(orders).where(and(eq(orders.id, orderId), eq(orders.customerId, customerId))).get();
  if (!row) throw new ValidationError('Không tìm thấy đơn.', 'notFound');
  cancelIfNew(row);
}

export function cancelOrderWithPhone(code: string, phone: string, ip: string): void {
  const found = trackOrder(code, phone, ip);
  if (!found) throw new ValidationError('Không tìm thấy đơn.', 'notFound');
  cancelIfNew(found);
}
