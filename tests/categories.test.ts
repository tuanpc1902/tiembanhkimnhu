import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import {
  saveCategory, listCategoryTree, flattenCategoryTree, getCategoryForEdit,
  findCategoryIdBySlug, deleteCategory, reorderCategories,
} from '@/lib/content/categories';
import { saveMenuItem } from '@/lib/content/menu';

const name = (vi: string, en = '') => ({ vi: { name: vi }, en: { name: en } });

describe('categories', () => {
  beforeEach(() => {
    resetDbForTests();
  });

  it('creates a category with a slug from the Vietnamese name; English is optional', () => {
    const id = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('Bánh Kem') });
    expect(findCategoryIdBySlug('banh-kem')).toBe(id);
    const edit = getCategoryForEdit(id)!;
    expect(edit.name).toEqual({ vi: { name: 'Bánh Kem' }, en: { name: '' } });
  });

  it('requires a Vietnamese name', () => {
    expect(() => saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('  ', 'Cakes') })).toThrow(ValidationError);
  });

  it('gives duplicate names unique slugs', () => {
    saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('Tart') });
    saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('Tart') });
    expect(findCategoryIdBySlug('tart-2')).toBeDefined();
  });

  it('builds a localized tree with English fallback, hiding inactive by default', () => {
    const cake = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('Bánh kem', 'Cakes') });
    saveCategory({ parentId: cake, isSeasonal: false, isActive: true, name: name('Bento') });
    saveCategory({ parentId: null, isSeasonal: false, isActive: false, name: name('Ẩn') });
    const en = listCategoryTree('en');
    expect(en).toHaveLength(1);
    expect(en[0].name).toBe('Cakes');
    expect(en[0].children[0].name).toBe('Bento');
    expect(listCategoryTree('vi', { includeInactive: true })).toHaveLength(2);
    expect(flattenCategoryTree(listCategoryTree('vi'))).toEqual([
      { id: cake, label: 'Bánh kem' },
      { id: en[0].children[0].id, label: 'Bánh kem › Bento' },
    ]);
  });

  it('refuses more than two levels and self-parenting', () => {
    const a = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('A') });
    const b = saveCategory({ parentId: a, isSeasonal: false, isActive: true, name: name('B') });
    expect(() => saveCategory({ parentId: b, isSeasonal: false, isActive: true, name: name('C') })).toThrow(ValidationError);
    expect(() => saveCategory({ id: a, parentId: a, isSeasonal: false, isActive: true, name: name('A') })).toThrow(ValidationError);
  });

  it('refuses to delete a category that has items or children', () => {
    const a = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('A') });
    saveCategory({ parentId: a, isSeasonal: false, isActive: true, name: name('B') });
    expect(() => deleteCategory(a)).toThrow(expect.objectContaining({ code: 'category-has-children' }));
    const c = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('C') });
    saveMenuItem({ categoryId: c, price: 1000, image: null, isAvailable: true, isFeatured: false, text: { vi: { name: 'X', description: '' }, en: { name: '', description: '' } } });
    expect(() => deleteCategory(c)).toThrow(expect.objectContaining({ code: 'category-has-items' }));
    const d = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('D') });
    deleteCategory(d);
    expect(getCategoryForEdit(d)).toBeUndefined();
  });

  it('refuses to update a category that was deleted in the meantime', () => {
    const a = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('A') });
    deleteCategory(a);
    expect(() => saveCategory({ id: a, parentId: null, isSeasonal: false, isActive: true, name: name('A2') })).toThrow(ValidationError);
    expect(getCategoryForEdit(a)).toBeUndefined();
  });

  it('reorders siblings', () => {
    const a = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('A') });
    const b = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('B') });
    reorderCategories([b, a]);
    expect(listCategoryTree('vi').map((c) => c.id)).toEqual([b, a]);
  });

  it('updates in place and keeps the slug', () => {
    const a = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: name('Cũ') });
    saveCategory({ id: a, parentId: null, isSeasonal: true, isActive: true, name: name('Mới', 'New') });
    const edit = getCategoryForEdit(a)!;
    expect(edit.slug).toBe('cu');
    expect(edit.isSeasonal).toBe(true);
    expect(edit.name.en.name).toBe('New');
  });
});
