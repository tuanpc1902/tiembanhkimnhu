import type { Locale } from '@/lib/i18n/locales';
import { foldText } from '@/lib/slug';
import { listCategoryTree } from './categories';
import { extraImagesOf, listMenuItems, loadLocalized, type LocalizedMenuItem, type MenuSection } from './menu';

// Read-side queries for the public site: menu sections, home category tiles, item pages, related items and search.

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
