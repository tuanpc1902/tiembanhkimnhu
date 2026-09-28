/** The order basket lives in the visitor's browser only; nothing is sent to the server. */
export type BasketLine = { id: number; name: string; price: number; qty: number };

export const MAX_LINE_QTY = 99;
const MAX_LINES = 50;
const MAX_NAME = 120;
export const BASKET_STORAGE_KEY = 'kn-basket';

const clampQty = (n: number) => Math.min(MAX_LINE_QTY, Math.max(1, Math.floor(n)));

export function addLine(lines: BasketLine[], item: Omit<BasketLine, 'qty'>): BasketLine[] {
  const found = lines.find((l) => l.id === item.id);
  if (found) return lines.map((l) => (l.id === item.id ? { ...l, qty: clampQty(l.qty + 1) } : l));
  return lines.length >= MAX_LINES ? lines : [...lines, { ...item, qty: 1 }];
}

/** Adds the lines of an earlier order to the basket: quantities are summed, and the size limits still hold. */
export function mergeLines(lines: BasketLine[], extra: BasketLine[]): BasketLine[] {
  return extra.reduce((acc, l) => {
    const found = acc.find((x) => x.id === l.id);
    if (found) return acc.map((x) => (x.id === l.id ? { ...x, qty: clampQty(x.qty + l.qty) } : x));
    return acc.length >= MAX_LINES ? acc : [...acc, { ...l, qty: clampQty(l.qty) }];
  }, lines);
}

export function setQty(lines: BasketLine[], id: number, qty: number): BasketLine[] {
  if (!Number.isFinite(qty) || qty < 1) return removeLine(lines, id);
  return lines.map((l) => (l.id === id ? { ...l, qty: clampQty(qty) } : l));
}

export const removeLine = (lines: BasketLine[], id: number): BasketLine[] => lines.filter((l) => l.id !== id);

export const basketCount = (lines: BasketLine[]): number => lines.reduce((n, l) => n + l.qty, 0);

/** Sum of priced lines; `hasUnpriced` tells the caller that "contact for price" items are not included. */
export function basketTotal(lines: BasketLine[]): { amount: number; hasUnpriced: boolean } {
  return {
    amount: lines.reduce((sum, l) => sum + l.price * l.qty, 0),
    hasUnpriced: lines.some((l) => l.price <= 0),
  };
}

/** Reads what localStorage returned; anything malformed is ignored rather than trusted. */
export function parseBasket(raw: string | null): BasketLine[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const seen = new Set<number>();
  const out: BasketLine[] = [];
  for (const entry of data) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { id, name, price, qty } = entry as Record<string, unknown>;
    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0 || seen.has(id)) continue;
    if (typeof name !== 'string' || typeof price !== 'number' || !Number.isFinite(price) || price < 0) continue;
    if (typeof qty !== 'number' || !Number.isFinite(qty) || qty < 1) continue;
    seen.add(id);
    out.push({ id, name: name.slice(0, MAX_NAME), price: Math.round(price), qty: clampQty(qty) });
    if (out.length >= MAX_LINES) break;
  }
  return out;
}

export type OrderLabels = { intro: string; total: string; contactPrice: string; outro: string };

/** Plain-text order to paste into Zalo/Messenger or an email. */
export function orderMessage(lines: BasketLine[], labels: OrderLabels, formatMoney: (n: number) => string): string {
  const rows = lines.map((l) => `- ${l.qty} x ${l.name} (${l.price > 0 ? formatMoney(l.price) : labels.contactPrice})`);
  const { amount, hasUnpriced } = basketTotal(lines);
  const parts = [labels.intro, ...rows];
  if (amount > 0) parts.push(`${labels.total}: ${formatMoney(amount)}${hasUnpriced ? ` + ${labels.contactPrice}` : ''}`);
  parts.push('', labels.outro);
  return parts.join('\n');
}
