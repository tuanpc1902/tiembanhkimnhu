import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { favourites, menuItems } from '@/db/schema';
import { listMenuItems, type LocalizedMenuItem } from '@/lib/content/menu';
import { ValidationError } from '@/lib/content/translations';
import type { Locale } from '@/lib/i18n/locales';

/** Adds the item to the customer's favourites, or removes it when it is already there. Returns whether it is a favourite now. */
export function toggleFavourite(customerId: number, menuItemId: number, now = Date.now()): boolean {
  const db = getDb();
  return db.transaction((tx) => {
    if (!tx.select({ id: menuItems.id }).from(menuItems).where(eq(menuItems.id, menuItemId)).get()) {
      throw new ValidationError('Món này không tồn tại.', 'missing');
    }
    const where = and(eq(favourites.customerId, customerId), eq(favourites.menuItemId, menuItemId));
    if (tx.select().from(favourites).where(where).get()) {
      tx.delete(favourites).where(where).run();
      return false;
    }
    tx.insert(favourites).values({ customerId, menuItemId, createdAt: now }).run();
    return true;
  });
}

export function listFavouriteIds(customerId: number): number[] {
  return getDb().select({ id: favourites.menuItemId }).from(favourites).where(eq(favourites.customerId, customerId)).all().map((r) => r.id);
}

/** Favourite items, most recently added first. Sold-out items stay (they may come back); items of hidden categories do not show. */
export function listFavouriteItems(customerId: number, locale: Locale): LocalizedMenuItem[] {
  const order = getDb()
    .select({ id: favourites.menuItemId })
    .from(favourites)
    .where(eq(favourites.customerId, customerId))
    .orderBy(desc(favourites.createdAt))
    .all()
    .map((r) => r.id);
  const items = new Map(listMenuItems(locale, { includeUnavailable: true }).map((i) => [i.id, i]));
  return order.flatMap((id) => (items.has(id) ? [items.get(id)!] : []));
}
