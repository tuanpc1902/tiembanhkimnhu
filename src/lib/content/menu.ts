import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { categories, menuItemTranslations, menuItems } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import type { Locale } from '@/lib/i18n/locales';
import { MAX_PRICE } from '@/lib/limits';
import { foldText } from '@/lib/slug';
import { isUploadPath } from '@/lib/uploads/path';
import { flattenCategoryTree, listCategoryTree } from './categories';
import { normalizeTranslations, toTranslationInput, ValidationError, type TranslationInput } from './translations';

const FIELDS = ['name', 'description'] as const;

export type MenuItemInput = {
  id?: number;
  categoryId: number;
  price: number;
  image: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  text: TranslationInput<'name' | 'description'>;
};

export type LocalizedMenuItem = {
  id: number;
  categoryId: number;
  price: number;
  image: string | null;
  isAvailable: boolean;
  isFeatured: boolean;
  name: string;
  description: string;
};

export type MenuSection = { categoryId: number; slug: string; title: string; isSeasonal: boolean; items: LocalizedMenuItem[] };

export function saveMenuItem(input: MenuItemInput): number {
  if (!Number.isInteger(input.price) || input.price < 0 || input.price > MAX_PRICE) {
    throw new ValidationError(`Giá phải là số nguyên từ 0 đến ${MAX_PRICE.toLocaleString('vi-VN')} (VND). Nhập 0 để hiển thị "Liên hệ".`);
  }
  if (input.image !== null && !isUploadPath(input.image)) throw new ValidationError('Ảnh không hợp lệ.');
  const rows = normalizeTranslations(input.text, FIELDS, ['name'], 'Món');
  return getDb().transaction((tx) => {
    if (!tx.select({ id: categories.id }).from(categories).where(eq(categories.id, input.categoryId)).get()) {
      throw new ValidationError('Danh mục không tồn tại.');
    }
    const values = {
      categoryId: input.categoryId,
      price: input.price,
      image: input.image,
      isAvailable: input.isAvailable,
      isFeatured: input.isFeatured,
    };
    let id = input.id;
    if (id !== undefined) {
      if (!tx.select({ id: menuItems.id }).from(menuItems).where(eq(menuItems.id, id)).get()) {
        throw new ValidationError('Món này đã bị xoá ở nơi khác. Hãy tải lại trang.');
      }
      tx.update(menuItems).set(values).where(eq(menuItems.id, id)).run();
    } else {
      const max = tx.select({ m: sql<number>`coalesce(max(${menuItems.sortOrder}), 0)` }).from(menuItems).get()?.m ?? 0;
      id = tx.insert(menuItems).values({ ...values, sortOrder: max + 1 }).returning({ id: menuItems.id }).get().id;
    }
    tx.delete(menuItemTranslations).where(eq(menuItemTranslations.menuItemId, id)).run();
    tx.insert(menuItemTranslations)
      .values(rows.map((r) => ({ menuItemId: id as number, locale: r.locale, name: r.name, description: r.description })))
      .run();
    return id;
  });
}

function loadLocalized(locale: Locale): LocalizedMenuItem[] {
  const db = getDb();
  const items = db.select().from(menuItems).orderBy(asc(menuItems.sortOrder), asc(menuItems.id)).all();
  const trans = db.select().from(menuItemTranslations).all();
  return items.map((i) => ({
    id: i.id,
    categoryId: i.categoryId,
    price: i.price,
    image: i.image,
    isAvailable: i.isAvailable,
    isFeatured: i.isFeatured,
    ...localize(trans.filter((t) => t.menuItemId === i.id), locale, FIELDS),
  }));
}

export function listMenuItems(
  locale: Locale,
  opts: { categoryId?: number; featuredOnly?: boolean; includeUnavailable?: boolean; includeHiddenCategories?: boolean; limit?: number } = {},
): LocalizedMenuItem[] {
  let items = loadLocalized(locale);
  if (!opts.includeHiddenCategories) {
    // Items of a hidden category, or of a child of a hidden parent, must not show up publicly.
    const visible = new Set(flattenCategoryTree(listCategoryTree(locale)).map((c) => c.id));
    items = items.filter((i) => visible.has(i.categoryId));
  }
  if (opts.categoryId !== undefined) items = items.filter((i) => i.categoryId === opts.categoryId);
  if (opts.featuredOnly) items = items.filter((i) => i.isFeatured);
  if (!opts.includeUnavailable) items = items.filter((i) => i.isAvailable);
  return opts.limit ? items.slice(0, opts.limit) : items;
}

export function getMenuSections(locale: Locale): MenuSection[] {
  const items = loadLocalized(locale);
  const sections: MenuSection[] = [];
  for (const root of listCategoryTree(locale)) {
    const entries = [
      { cat: root, title: root.name },
      ...root.children.map((c) => ({ cat: c, title: `${root.name} › ${c.name}` })),
    ];
    for (const { cat, title } of entries) {
      const inCat = items.filter((i) => i.categoryId === cat.id);
      if (inCat.length) sections.push({ categoryId: cat.id, slug: cat.slug, title, isSeasonal: cat.isSeasonal, items: inCat });
    }
  }
  return sections;
}

export function listMenuItemsAdmin(opts: { q?: string; categoryId?: number } = {}): Array<LocalizedMenuItem & { categoryName: string }> {
  const names = new Map(flattenCategoryTree(listCategoryTree('vi', { includeInactive: true })).map((c) => [c.id, c.label]));
  const needle = foldText(opts.q ?? '');
  return loadLocalized('vi')
    .filter((i) => (opts.categoryId === undefined || i.categoryId === opts.categoryId) && (!needle || foldText(i.name).includes(needle)))
    .map((i) => ({ ...i, categoryName: names.get(i.categoryId) ?? '' }));
}

export function getMenuItemForEdit(id: number) {
  const db = getDb();
  const i = db.select().from(menuItems).where(eq(menuItems.id, id)).get();
  if (!i) return undefined;
  const rows = db.select().from(menuItemTranslations).where(eq(menuItemTranslations.menuItemId, id)).all();
  return { ...i, text: toTranslationInput(rows, FIELDS) };
}

export function deleteMenuItem(id: number): string | null {
  const db = getDb();
  const row = db.select({ image: menuItems.image }).from(menuItems).where(eq(menuItems.id, id)).get();
  db.delete(menuItems).where(eq(menuItems.id, id)).run();
  return row?.image ?? null;
}

export function reorderMenuItems(ids: number[]): void {
  getDb().transaction((tx) => {
    ids.forEach((id, i) => tx.update(menuItems).set({ sortOrder: i }).where(eq(menuItems.id, id)).run());
  });
}

export function findMenuItemByName(categoryId: number, viName: string): number | undefined {
  return getDb()
    .select({ id: menuItems.id })
    .from(menuItems)
    .innerJoin(menuItemTranslations, eq(menuItemTranslations.menuItemId, menuItems.id))
    .where(and(eq(menuItems.categoryId, categoryId), eq(menuItemTranslations.locale, 'vi'), eq(menuItemTranslations.name, viName)))
    .get()?.id;
}

export type BulkPatch = { categoryId?: number; isAvailable?: boolean; isFeatured?: boolean };

/** Applies one change to many items at once. Returns how many items were updated (unknown ids are ignored). */
export function bulkUpdateMenuItems(ids: number[], patch: BulkPatch): number {
  if (ids.length === 0) throw new ValidationError('Hãy chọn ít nhất một món.');
  const set: BulkPatch = {};
  if (patch.categoryId !== undefined) set.categoryId = patch.categoryId;
  if (patch.isAvailable !== undefined) set.isAvailable = patch.isAvailable;
  if (patch.isFeatured !== undefined) set.isFeatured = patch.isFeatured;
  if (Object.keys(set).length === 0) throw new ValidationError('Không có thay đổi nào để áp dụng.');
  return getDb().transaction((tx) => {
    if (set.categoryId !== undefined && !tx.select({ id: categories.id }).from(categories).where(eq(categories.id, set.categoryId)).get()) {
      throw new ValidationError('Danh mục không tồn tại.');
    }
    return tx.update(menuItems).set(set).where(inArray(menuItems.id, ids)).run().changes;
  });
}

export type NeedsEnglish = { id: number; name: string; description: string; enDescription: string; image: string | null };

/** Items whose English name is still empty, in menu order, with their Vietnamese text for reference. */
export function listMenuNeedingEnglish(limit?: number): NeedsEnglish[] {
  const db = getDb();
  const items = db.select().from(menuItems).orderBy(asc(menuItems.sortOrder), asc(menuItems.id)).all();
  const trans = db.select().from(menuItemTranslations).all();
  const out: NeedsEnglish[] = [];
  for (const i of items) {
    const en = trans.find((t) => t.menuItemId === i.id && t.locale === 'en');
    if (en && en.name.trim() !== '') continue;
    const vi = trans.find((t) => t.menuItemId === i.id && t.locale === 'vi');
    // An English description can exist without an English name (the full form allows it); show it so it is not lost on save.
    out.push({ id: i.id, name: vi?.name ?? '', description: vi?.description ?? '', enDescription: en?.description ?? '', image: i.image });
  }
  return limit ? out.slice(0, limit) : out;
}

/** Saves only the English text of one item; the Vietnamese text is untouched. Empty text removes the English row. */
export function saveMenuItemEnglish(id: number, text: { name: string; description: string }): void {
  const name = text.name.trim();
  const description = text.description.trim();
  getDb().transaction((tx) => {
    if (!tx.select({ id: menuItems.id }).from(menuItems).where(eq(menuItems.id, id)).get()) {
      throw new ValidationError('Món này không còn tồn tại. Hãy tải lại trang.');
    }
    tx.delete(menuItemTranslations).where(and(eq(menuItemTranslations.menuItemId, id), eq(menuItemTranslations.locale, 'en'))).run();
    if (name || description) tx.insert(menuItemTranslations).values({ menuItemId: id, locale: 'en', name, description }).run();
  });
}

export type CategoryTile = { id: number; slug: string; name: string; isSeasonal: boolean; count: number; cover: string | null };

/** One tile per active top-level category that has available items: name, item count and the first photo found. */
export function getCategoryTiles(locale: Locale): CategoryTile[] {
  const items = loadLocalized(locale).filter((i) => i.isAvailable);
  const tiles: CategoryTile[] = [];
  for (const root of listCategoryTree(locale)) {
    const ids = new Set([root.id, ...root.children.map((c) => c.id)]);
    const inTree = items.filter((i) => ids.has(i.categoryId));
    if (inTree.length === 0) continue;
    tiles.push({ id: root.id, slug: root.slug, name: root.name, isSeasonal: root.isSeasonal, count: inTree.length, cover: inTree.find((i) => i.image)?.image ?? null });
  }
  return tiles;
}
