import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { saveCategory } from '@/lib/content/categories';
import {
  saveMenuItem, deleteMenuItem, bulkDeleteMenuItems, getMenuItemForEdit, type MenuItemInput,
} from '@/lib/content/menu';
import { getMenuItemDetail, listRelatedMenuItems, searchMenuItems } from '@/lib/content/menu-browse';
import { MAX_EXTRA_IMAGES } from '@/lib/limits';

const P = (n: number) => `2026/09/${n.toString(16).padStart(16, '0')}.webp`;

let cakes: number;
let bento: number;
let hidden: number;

const item = (over: Partial<MenuItemInput> & { vi: string; en?: string; desc?: string }): MenuItemInput => ({
  categoryId: cakes,
  price: 10000,
  image: null,
  isAvailable: true,
  isFeatured: false,
  text: { vi: { name: over.vi, description: over.desc ?? '' }, en: { name: over.en ?? '', description: '' } },
  ...over,
});

beforeEach(() => {
  resetDbForTests();
  cakes = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh kem' }, en: { name: 'Cakes' } } });
  bento = saveCategory({ parentId: cakes, isSeasonal: false, isActive: true, name: { vi: { name: 'Bento' }, en: { name: '' } } });
  hidden = saveCategory({ parentId: null, isSeasonal: false, isActive: false, name: { vi: { name: 'Ẩn' }, en: { name: '' } } });
});

describe('extra photos', () => {
  it('stores extra photos in order, replaces them on update and leaves them alone when not given', () => {
    const id = saveMenuItem(item({ vi: 'A', image: P(1), extraImages: [P(2), P(3)] }));
    expect(getMenuItemForEdit(id)!.extraImages).toEqual([P(2), P(3)]);
    saveMenuItem(item({ id, vi: 'A', image: P(1) }));
    expect(getMenuItemForEdit(id)!.extraImages).toEqual([P(2), P(3)]);
    saveMenuItem(item({ id, vi: 'A', image: P(1), extraImages: [P(3)] }));
    expect(getMenuItemForEdit(id)!.extraImages).toEqual([P(3)]);
    saveMenuItem(item({ id, vi: 'A', image: P(1), extraImages: [] }));
    expect(getMenuItemForEdit(id)!.extraImages).toEqual([]);
  });

  it('rejects bad paths and too many photos', () => {
    expect(() => saveMenuItem(item({ vi: 'A', extraImages: ['../etc/passwd'] }))).toThrow(ValidationError);
    const many = Array.from({ length: MAX_EXTRA_IMAGES + 1 }, (_, i) => P(i + 10));
    expect(() => saveMenuItem(item({ vi: 'A', extraImages: many }))).toThrow(ValidationError);
  });

  it('removes the extra photo rows with the item', () => {
    const id = saveMenuItem(item({ vi: 'A', extraImages: [P(2)] }));
    deleteMenuItem(id);
    expect(getMenuItemForEdit(id)).toBeUndefined();
  });
});

describe('item detail', () => {
  it('returns the main photo first, then the extras without duplicates, with its category', () => {
    const id = saveMenuItem(item({ vi: 'Bento Mèo', en: 'Cat bento', categoryId: bento, image: P(1), extraImages: [P(2), P(1)] }));
    const vi = getMenuItemDetail('vi', id)!;
    expect(vi.images).toEqual([P(1), P(2)]);
    expect(vi.category).toMatchObject({ id: bento, slug: expect.any(String) });
    expect(getMenuItemDetail('en', id)!.name).toBe('Cat bento');
  });

  it('has no photos list entries for an item without any photo', () => {
    expect(getMenuItemDetail('vi', saveMenuItem(item({ vi: 'A' })))!.images).toEqual([]);
  });

  it('is undefined for unknown items and for items of a hidden category, but shows sold-out items', () => {
    expect(getMenuItemDetail('vi', 999)).toBeUndefined();
    expect(getMenuItemDetail('vi', saveMenuItem(item({ vi: 'X', categoryId: hidden })))).toBeUndefined();
    expect(getMenuItemDetail('vi', saveMenuItem(item({ vi: 'Hết', isAvailable: false })))?.isAvailable).toBe(false);
  });

  it('lists related items from the same category, available only, never the item itself', () => {
    const a = saveMenuItem(item({ vi: 'A' }));
    const b = saveMenuItem(item({ vi: 'B' }));
    saveMenuItem(item({ vi: 'C', isAvailable: false }));
    saveMenuItem(item({ vi: 'D', categoryId: bento }));
    expect(listRelatedMenuItems('vi', a).map((i) => i.name)).toEqual(['B']);
    expect(listRelatedMenuItems('vi', b, 1).map((i) => i.name)).toEqual(['A']);
    expect(listRelatedMenuItems('vi', 999)).toEqual([]);
  });
});

describe('search', () => {
  beforeEach(() => {
    saveMenuItem(item({ vi: 'Tiramisu Premium', en: 'Tiramisu Premium', price: 135000, desc: 'Cốt bánh mềm, kem mascarpone' }));
    saveMenuItem(item({ vi: 'Bánh Mì Cốm Dừa', price: 28000, categoryId: bento }));
    saveMenuItem(item({ vi: 'Bánh kem Liên hệ', price: 0 }));
    saveMenuItem(item({ vi: 'Bánh hết hàng', price: 5000, isAvailable: false }));
    saveMenuItem(item({ vi: 'Món ẩn', categoryId: hidden }));
  });
  const names = (o: Parameters<typeof searchMenuItems>[1]) => searchMenuItems('vi', o).map((i) => i.name);

  it('ignores accents and case and needs every word to match, in name or description', () => {
    expect(names({ q: 'TIRAMISU' })).toEqual(['Tiramisu Premium']);
    expect(names({ q: 'com dua' })).toEqual(['Bánh Mì Cốm Dừa']);
    expect(names({ q: 'mascarpone tiramisu' })).toEqual(['Tiramisu Premium']);
    expect(names({ q: 'mascarpone dừa' })).toEqual([]);
  });

  it('never returns items of hidden categories, and keeps sold-out items', () => {
    expect(names({})).not.toContain('Món ẩn');
    expect(names({ q: 'hết hàng' })).toEqual(['Bánh hết hàng']);
  });

  it('filters by category including its sub-categories', () => {
    expect(names({ categoryId: bento })).toEqual(['Bánh Mì Cốm Dừa']);
    expect(names({ categoryId: cakes })).toEqual(['Tiramisu Premium', 'Bánh Mì Cốm Dừa', 'Bánh kem Liên hệ', 'Bánh hết hàng']);
  });

  it('sorts by price with "contact for price" items last, or by name', () => {
    expect(names({ sort: 'price-asc' })).toEqual(['Bánh hết hàng', 'Bánh Mì Cốm Dừa', 'Tiramisu Premium', 'Bánh kem Liên hệ']);
    expect(names({ sort: 'price-desc' })).toEqual(['Tiramisu Premium', 'Bánh Mì Cốm Dừa', 'Bánh hết hàng', 'Bánh kem Liên hệ']);
    expect(names({ sort: 'name' })).toEqual(['Bánh hết hàng', 'Bánh kem Liên hệ', 'Bánh Mì Cốm Dừa', 'Tiramisu Premium']);
  });

  it('a blank query means no filter', () => {
    expect(names({ q: '   ' })).toHaveLength(4);
  });
});

describe('bulk delete', () => {
  it('deletes the selected items and reports every photo file they used, once each', () => {
    const a = saveMenuItem(item({ vi: 'A', image: P(1), extraImages: [P(2), P(3)] }));
    const b = saveMenuItem(item({ vi: 'B', image: P(2) }));
    const keep = saveMenuItem(item({ vi: 'Giữ', image: P(9) }));
    const { count, images } = bulkDeleteMenuItems([a, b, 999]);
    expect(count).toBe(2);
    expect([...images].sort()).toEqual([P(1), P(2), P(3)]);
    expect(getMenuItemForEdit(a)).toBeUndefined();
    expect(getMenuItemForEdit(b)).toBeUndefined();
    expect(getMenuItemForEdit(keep)).toBeDefined();
  });

  it('refuses an empty selection', () => {
    expect(() => bulkDeleteMenuItems([])).toThrow(ValidationError);
  });
});
