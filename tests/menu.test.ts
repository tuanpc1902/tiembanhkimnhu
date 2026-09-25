import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { saveCategory } from '@/lib/content/categories';
import {
  saveMenuItem, listMenuItems, listMenuItemsAdmin, getMenuItemForEdit,
  deleteMenuItem, reorderMenuItems, findMenuItemByName, bulkUpdateMenuItems, listMenuNeedingEnglish, saveMenuItemEnglish, type MenuItemInput,
} from '@/lib/content/menu';
import { getCategoryTiles, getMenuSections } from '@/lib/content/menu-browse';

let catA: number;
let catB: number;

const item = (over: Partial<MenuItemInput> & { vi: string; en?: string; desc?: string; enDesc?: string }): MenuItemInput => ({
  categoryId: catA,
  price: 10000,
  image: null,
  isAvailable: true,
  isFeatured: false,
  text: { vi: { name: over.vi, description: over.desc ?? '' }, en: { name: over.en ?? '', description: over.enDesc ?? '' } },
  ...over,
});

beforeEach(() => {
  resetDbForTests();
  catA = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh kem' }, en: { name: 'Cakes' } } });
  catB = saveCategory({ parentId: catA, isSeasonal: false, isActive: true, name: { vi: { name: 'Bento' }, en: { name: '' } } });
});

describe('menu items', () => {
  it('saves and localizes with per-field fallback, including whitespace-only English', () => {
    saveMenuItem(item({ vi: 'Tiramisu', en: '   ', desc: 'Mô tả', enDesc: 'Desc' }));
    const [en] = listMenuItems('en');
    expect(en).toMatchObject({ name: 'Tiramisu', description: 'Desc' });
    const [vi] = listMenuItems('vi');
    expect(vi.description).toBe('Mô tả');
  });

  it('validates price, category, image path and Vietnamese name', () => {
    expect(() => saveMenuItem(item({ vi: 'X', price: -1 }))).toThrow(ValidationError);
    expect(() => saveMenuItem(item({ vi: 'X', price: 1.5 }))).toThrow(ValidationError);
    expect(() => saveMenuItem(item({ vi: 'X', price: 1_000_000_001 }))).toThrow(ValidationError);
    expect(() => saveMenuItem(item({ vi: 'X', categoryId: 9999 }))).toThrow(ValidationError);
    expect(() => saveMenuItem(item({ vi: 'X', image: '../../etc/passwd' }))).toThrow(ValidationError);
    expect(() => saveMenuItem(item({ vi: ' ' }))).toThrow(ValidationError);
    expect(() => saveMenuItem(item({ vi: 'Free', price: 0 }))).not.toThrow();
  });

  it('refuses to update an item that was deleted in another tab', () => {
    const a = saveMenuItem(item({ vi: 'A' }));
    deleteMenuItem(a);
    expect(() => saveMenuItem(item({ id: a, vi: 'A2' }))).toThrow(ValidationError);
    expect(getMenuItemForEdit(a)).toBeUndefined();
  });

  it('filters featured and hides unavailable items by default', () => {
    saveMenuItem(item({ vi: 'A', isFeatured: true }));
    saveMenuItem(item({ vi: 'B', isFeatured: true, isAvailable: false }));
    saveMenuItem(item({ vi: 'C' }));
    expect(listMenuItems('vi', { featuredOnly: true }).map((i) => i.name)).toEqual(['A']);
    expect(listMenuItems('vi', { includeUnavailable: true }).map((i) => i.name)).toEqual(['A', 'B', 'C']);
    expect(listMenuItems('vi', { limit: 1 })).toHaveLength(1);
  });

  it('builds home category tiles from active top-level categories with a cover photo and item count', () => {
    saveMenuItem(item({ vi: 'Không ảnh', categoryId: catA }));
    saveMenuItem(item({ vi: 'Có ảnh', categoryId: catB, image: '2026/09/0000000000000007.webp' }));
    saveMenuItem(item({ vi: 'Hết hàng', categoryId: catB, image: '2026/09/0000000000000008.webp', isAvailable: false }));
    const other = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Trống' }, en: { name: '' } } });
    const tiles = getCategoryTiles('en');
    expect(tiles.map((t) => t.name)).toEqual(['Cakes']); // 'Trống' has no items, so no tile
    expect(tiles[0]).toMatchObject({ slug: 'banh-kem', count: 2, cover: '2026/09/0000000000000007.webp' }); // child photo, available items only
    expect(other).toBeGreaterThan(0);
  });

  it('lists items still missing an English name and saves English without touching Vietnamese', () => {
    const a = saveMenuItem(item({ vi: 'A', desc: 'Mô tả A' }));
    const b = saveMenuItem(item({ vi: 'B', en: 'Bee' }));
    const c = saveMenuItem(item({ vi: 'C' }));
    expect(listMenuNeedingEnglish().map((i) => i.id)).toEqual([a, c]);
    expect(listMenuNeedingEnglish()[0]).toMatchObject({ name: 'A', description: 'Mô tả A' });
    expect(listMenuNeedingEnglish(1)).toHaveLength(1);
    expect(b).toBeGreaterThan(0);

    saveMenuItemEnglish(a, { name: ' Ay ', description: 'Desc A' });
    expect(listMenuNeedingEnglish().map((i) => i.id)).toEqual([c]);
    expect(listMenuItems('en').find((i) => i.id === a)).toMatchObject({ name: 'Ay', description: 'Desc A' });
    expect(listMenuItems('vi').find((i) => i.id === a)).toMatchObject({ name: 'A', description: 'Mô tả A' });

    saveMenuItemEnglish(a, { name: '', description: '' }); // clearing removes the English row
    expect(listMenuNeedingEnglish().map((i) => i.id)).toContain(a);
    expect(() => saveMenuItemEnglish(9999, { name: 'x', description: '' })).toThrow(ValidationError);
  });

  it('keeps an existing English description visible to the quick-translate screen', () => {
    const a = saveMenuItem(item({ vi: 'A', desc: 'Mô tả', en: '', enDesc: 'Hand-written English' }));
    const [row] = listMenuNeedingEnglish();
    expect(row).toMatchObject({ id: a, enDescription: 'Hand-written English' });
    saveMenuItemEnglish(a, { name: 'Ay', description: row.enDescription });
    expect(listMenuItems('en')[0]).toMatchObject({ name: 'Ay', description: 'Hand-written English' });
  });

  it('bulk-updates category, availability and featured flag for many items at once', () => {
    const a = saveMenuItem(item({ vi: 'A' }));
    const b = saveMenuItem(item({ vi: 'B' }));
    const c = saveMenuItem(item({ vi: 'C' }));
    expect(bulkUpdateMenuItems([a, b], { categoryId: catB })).toBe(2);
    expect(listMenuItems('vi', { categoryId: catB }).map((i) => i.name)).toEqual(['A', 'B']);
    expect(bulkUpdateMenuItems([a, c], { isAvailable: false })).toBe(2);
    expect(listMenuItems('vi').map((i) => i.name)).toEqual(['B']);
    expect(bulkUpdateMenuItems([b], { isFeatured: true })).toBe(1);
    expect(listMenuItems('vi', { featuredOnly: true }).map((i) => i.name)).toEqual(['B']);
  });

  it('bulk update rejects empty selections, empty patches and unknown categories, and ignores unknown ids', () => {
    const a = saveMenuItem(item({ vi: 'A' }));
    expect(() => bulkUpdateMenuItems([], { isFeatured: true })).toThrow(ValidationError);
    expect(() => bulkUpdateMenuItems([a], {})).toThrow(ValidationError);
    expect(() => bulkUpdateMenuItems([a], { categoryId: 9999 })).toThrow(ValidationError);
    expect(bulkUpdateMenuItems([a, 424242], { isFeatured: true })).toBe(1);
  });

  it('does not list items of hidden categories (or of children of hidden parents) unless asked', () => {
    saveMenuItem(item({ vi: 'Nổi bật', isFeatured: true, categoryId: catB }));
    expect(listMenuItems('vi', { featuredOnly: true }).map((i) => i.name)).toEqual(['Nổi bật']);

    saveCategory({ id: catA, parentId: null, isSeasonal: false, isActive: false, name: { vi: { name: 'Bánh kem' }, en: { name: 'Cakes' } } });
    expect(listMenuItems('vi', { featuredOnly: true })).toEqual([]);
    expect(listMenuItems('vi', { featuredOnly: true, includeHiddenCategories: true }).map((i) => i.name)).toEqual(['Nổi bật']);

    saveCategory({ id: catA, parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh kem' }, en: { name: 'Cakes' } } });
    expect(listMenuItems('vi', { featuredOnly: true }).map((i) => i.name)).toEqual(['Nổi bật']);
  });

  it('groups items into sections titled with the category path, skipping empty categories', () => {
    saveMenuItem(item({ vi: 'Tiramisu', categoryId: catA }));
    saveMenuItem(item({ vi: 'Bento hoa', categoryId: catB }));
    const sections = getMenuSections('en');
    expect(sections.map((s) => s.title)).toEqual(['Cakes', 'Cakes › Bento']);
    expect(sections[1].items[0].name).toBe('Bento hoa');
    saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Rỗng' }, en: { name: '' } } });
    expect(getMenuSections('vi')).toHaveLength(2);
  });

  it('marks unavailable items in sections instead of dropping them', () => {
    saveMenuItem(item({ vi: 'Hết hàng', isAvailable: false }));
    expect(getMenuSections('vi')[0].items[0].isAvailable).toBe(false);
  });

  it('admin search ignores accents and case and can filter by category', () => {
    saveMenuItem(item({ vi: 'Bánh Mì Cốm' }));
    saveMenuItem(item({ vi: 'Tart', categoryId: catB }));
    expect(listMenuItemsAdmin({ q: 'BANH mi' }).map((i) => i.name)).toEqual(['Bánh Mì Cốm']);
    expect(listMenuItemsAdmin({ categoryId: catB }).map((i) => i.name)).toEqual(['Tart']);
    expect(listMenuItemsAdmin()[0].categoryName).toBe('Bánh kem');
  });

  it('updates, reorders, finds by name and deletes returning the image path', () => {
    const a = saveMenuItem(item({ vi: 'A', image: '2026/09/0123456789abcdef.webp' }));
    const b = saveMenuItem(item({ vi: 'B' }));
    saveMenuItem(item({ id: a, vi: 'A2', price: 5, image: '2026/09/0123456789abcdef.webp' }));
    expect(getMenuItemForEdit(a)!.text.vi.name).toBe('A2');
    reorderMenuItems([b, a]);
    expect(listMenuItems('vi').map((i) => i.id)).toEqual([b, a]);
    expect(findMenuItemByName(catA, 'A2')).toBe(a);
    expect(findMenuItemByName(catA, 'nope')).toBeUndefined();
    expect(deleteMenuItem(a)).toBe('2026/09/0123456789abcdef.webp');
    expect(getMenuItemForEdit(a)).toBeUndefined();
  });
});
