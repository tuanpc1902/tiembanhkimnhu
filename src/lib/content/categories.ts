import { asc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { categories, categoryTranslations, menuItems } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import type { Locale } from '@/lib/i18n/locales';
import { uniqueSlug } from '@/lib/slug';
import { normalizeTranslations, toTranslationInput, ValidationError, type TranslationInput } from './translations';

const FIELDS = ['name'] as const;

export type CategoryInput = {
  id?: number;
  slug?: string;
  parentId: number | null;
  isSeasonal: boolean;
  isActive: boolean;
  name: TranslationInput<'name'>;
};

export type LocalizedCategory = {
  id: number;
  parentId: number | null;
  slug: string;
  name: string;
  isSeasonal: boolean;
  isActive: boolean;
  children: LocalizedCategory[];
};

export function saveCategory(input: CategoryInput): number {
  const rows = normalizeTranslations(input.name, FIELDS, ['name'], 'Danh mục');
  return getDb().transaction((tx) => {
    if (input.parentId !== null) {
      if (input.parentId === input.id) throw new ValidationError('Danh mục không thể là con của chính nó.');
      const parent = tx.select().from(categories).where(eq(categories.id, input.parentId)).get();
      if (!parent) throw new ValidationError('Danh mục cha không tồn tại.');
      if (parent.parentId !== null) throw new ValidationError('Chỉ hỗ trợ tối đa hai cấp danh mục.');
      if (input.id !== undefined) {
        const child = tx.select({ id: categories.id }).from(categories).where(eq(categories.parentId, input.id)).get();
        if (child) throw new ValidationError('Danh mục đang có danh mục con nên không thể trở thành danh mục con.');
      }
    }
    let id = input.id;
    if (id !== undefined) {
      if (!tx.select({ id: categories.id }).from(categories).where(eq(categories.id, id)).get()) {
        throw new ValidationError('Danh mục này đã bị xoá ở nơi khác. Hãy tải lại trang.');
      }
      tx.update(categories)
        .set({ parentId: input.parentId, isSeasonal: input.isSeasonal, isActive: input.isActive })
        .where(eq(categories.id, id))
        .run();
    } else {
      const slug = uniqueSlug(
        input.slug || rows[0].name,
        (s) => !!tx.select({ id: categories.id }).from(categories).where(eq(categories.slug, s)).get(),
      );
      const max = tx.select({ m: sql<number>`coalesce(max(${categories.sortOrder}), 0)` }).from(categories).get()?.m ?? 0;
      id = tx
        .insert(categories)
        .values({ slug, parentId: input.parentId, sortOrder: max + 1, isSeasonal: input.isSeasonal, isActive: input.isActive })
        .returning({ id: categories.id })
        .get().id;
    }
    tx.delete(categoryTranslations).where(eq(categoryTranslations.categoryId, id)).run();
    tx.insert(categoryTranslations).values(rows.map((r) => ({ categoryId: id as number, locale: r.locale, name: r.name }))).run();
    return id;
  });
}

export function listCategoryTree(locale: Locale, opts: { includeInactive?: boolean } = {}): LocalizedCategory[] {
  const db = getDb();
  const cats = db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)).all();
  const trans = db.select().from(categoryTranslations).all();
  const nodes = new Map<number, LocalizedCategory>();
  for (const c of cats) {
    if (!opts.includeInactive && !c.isActive) continue;
    const { name } = localize(trans.filter((t) => t.categoryId === c.id), locale, FIELDS);
    nodes.set(c.id, { id: c.id, parentId: c.parentId, slug: c.slug, name, isSeasonal: c.isSeasonal, isActive: c.isActive, children: [] });
  }
  const roots: LocalizedCategory[] = [];
  for (const node of nodes.values()) {
    if (node.parentId === null) roots.push(node);
    else nodes.get(node.parentId)?.children.push(node);
  }
  return roots;
}

export function flattenCategoryTree(tree: LocalizedCategory[]): Array<{ id: number; label: string }> {
  return tree.flatMap((root) => [
    { id: root.id, label: root.name },
    ...root.children.map((c) => ({ id: c.id, label: `${root.name} › ${c.name}` })),
  ]);
}

export function getCategoryForEdit(id: number) {
  const db = getDb();
  const c = db.select().from(categories).where(eq(categories.id, id)).get();
  if (!c) return undefined;
  const rows = db.select().from(categoryTranslations).where(eq(categoryTranslations.categoryId, id)).all();
  return { id: c.id, slug: c.slug, parentId: c.parentId, isSeasonal: c.isSeasonal, isActive: c.isActive, name: toTranslationInput(rows, FIELDS) };
}

export function findCategoryIdBySlug(slug: string): number | undefined {
  return getDb().select({ id: categories.id }).from(categories).where(eq(categories.slug, slug)).get()?.id;
}

export function deleteCategory(id: number): void {
  const db = getDb();
  if (db.select({ id: menuItems.id }).from(menuItems).where(eq(menuItems.categoryId, id)).get()) {
    throw new ValidationError('Danh mục đang có món. Hãy chuyển hoặc xoá các món trước.', 'category-has-items');
  }
  if (db.select({ id: categories.id }).from(categories).where(eq(categories.parentId, id)).get()) {
    throw new ValidationError('Danh mục đang có danh mục con.', 'category-has-children');
  }
  db.delete(categories).where(eq(categories.id, id)).run();
}

export function reorderCategories(ids: number[]): void {
  getDb().transaction((tx) => {
    ids.forEach((id, i) => tx.update(categories).set({ sortOrder: i }).where(eq(categories.id, id)).run());
  });
}
