import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { categories, menuItemImages, menuItemTranslations, menuItems } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import type { Locale } from '@/lib/i18n/locales';
import { MAX_EXTRA_IMAGES, MAX_PRICE } from '@/lib/limits';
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
  /** Extra photos after the main one. Omit to leave the saved ones unchanged; an array replaces them. */
  extraImages?: string[];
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
  if (input.extraImages) {
    if (input.extraImages.length > MAX_EXTRA_IMAGES) throw new ValidationError(`Tối đa ${MAX_EXTRA_IMAGES} ảnh phụ cho mỗi món.`);
    if (!input.extraImages.every(isUploadPath)) throw new ValidationError('Ảnh phụ không hợp lệ.');
  }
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
    if (input.extraImages) {
      tx.delete(menuItemImages).where(eq(menuItemImages.menuItemId, id)).run();
      if (input.extraImages.length) {
        tx.insert(menuItemImages).values(input.extraImages.map((image, i) => ({ menuItemId: id as number, image, sortOrder: i }))).run();
      }
    }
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
  return { ...i, extraImages: extraImagesOf(id), text: toTranslationInput(rows, FIELDS) };
}

function extraImagesOf(id: number): string[] {
  return getDb()
    .select({ image: menuItemImages.image })
    .from(menuItemImages)
    .where(eq(menuItemImages.menuItemId, id))
    .orderBy(asc(menuItemImages.sortOrder), asc(menuItemImages.id))
    .all()
    .map((r) => r.image);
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

export type MenuItemDetail = LocalizedMenuItem & { images: string[]; category: { id: number; slug: string; name: string } };

/** One item for its own page: all photos (main first, no duplicates) and its category. Hidden categories hide the item. */
export function getMenuItemDetail(locale: Locale, id: number): MenuItemDetail | undefined {
  const item = loadLocalized(locale).find((i) => i.id === id);
  if (!item) return undefined;
  const category = listCategoryTree(locale)
    .flatMap((root) => [root, ...root.children])
    .find((c) => c.id === item.categoryId);
  if (!category) return undefined;
  const images = [...new Set([...(item.image ? [item.image] : []), ...extraImagesOf(id)])];
  return { ...item, images, category: { id: category.id, slug: category.slug, name: category.name } };
}

/** Other available items from the same category. */
export function listRelatedMenuItems(locale: Locale, id: number, limit = 4): LocalizedMenuItem[] {
  const self = loadLocalized(locale).find((i) => i.id === id);
  if (!self) return [];
  return listMenuItems(locale, { categoryId: self.categoryId })
    .filter((i) => i.id !== id)
    .slice(0, limit);
}

export type MenuSort = 'default' | 'price-asc' | 'price-desc' | 'name';
export const MENU_SORTS: readonly MenuSort[] = ['default', 'price-asc', 'price-desc', 'name'];

/** Public search: every word must appear in the name or description (accents and case ignored). Sold-out items stay. */
export function searchMenuItems(locale: Locale, opts: { q?: string; categoryId?: number; sort?: MenuSort } = {}): LocalizedMenuItem[] {
  let items = listMenuItems(locale, { includeUnavailable: true });
  if (opts.categoryId !== undefined) {
    const root = listCategoryTree(locale).find((c) => c.id === opts.categoryId || c.children.some((k) => k.id === opts.categoryId));
    const ids = new Set(root && root.id === opts.categoryId ? [root.id, ...root.children.map((c) => c.id)] : [opts.categoryId]);
    items = items.filter((i) => ids.has(i.categoryId));
  }
  const words = foldText(opts.q ?? '').split(/\s+/).filter(Boolean);
  if (words.length) {
    items = items.filter((i) => {
      const hay = foldText(`${i.name} ${i.description}`);
      return words.every((w) => hay.includes(w));
    });
  }
  // "Contact for price" items (price 0) go last when sorting by price.
  const byPrice = (dir: 1 | -1) => (a: LocalizedMenuItem, b: LocalizedMenuItem) =>
    (a.price === 0 ? 1 : 0) - (b.price === 0 ? 1 : 0) || dir * (a.price - b.price);
  if (opts.sort === 'price-asc') items = [...items].sort(byPrice(1));
  else if (opts.sort === 'price-desc') items = [...items].sort(byPrice(-1));
  else if (opts.sort === 'name') items = [...items].sort((a, b) => foldText(a.name).localeCompare(foldText(b.name)));
  return items;
}

/** Deletes many items. Returns how many were removed and every photo path they used (main and extra, once each). */
export function bulkDeleteMenuItems(ids: number[]): { count: number; images: string[] } {
  if (ids.length === 0) throw new ValidationError('Hãy chọn ít nhất một món.');
  return getDb().transaction((tx) => {
    const rows = tx.select({ id: menuItems.id, image: menuItems.image }).from(menuItems).where(inArray(menuItems.id, ids)).all();
    if (rows.length === 0) return { count: 0, images: [] };
    const found = rows.map((r) => r.id);
    const extras = tx.select({ image: menuItemImages.image }).from(menuItemImages).where(inArray(menuItemImages.menuItemId, found)).all();
    const images = [...new Set([...rows.map((r) => r.image), ...extras.map((e) => e.image)].filter((p): p is string => !!p))];
    tx.delete(menuItems).where(inArray(menuItems.id, found)).run(); // translations and extra photo rows cascade
    return { count: rows.length, images };
  });
}
