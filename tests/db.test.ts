import { describe, it, expect, beforeEach } from 'vitest';
import { eq } from 'drizzle-orm';
import { getDb, resetDbForTests } from '@/db/client';
import { categories, categoryTranslations, menuItems } from '@/db/schema';

describe('database', () => {
  beforeEach(() => {
    resetDbForTests();
  });

  it('migrates on creation and cascades translations when a category is deleted', () => {
    const db = getDb();
    const { id } = db.insert(categories).values({ slug: 'a' }).returning({ id: categories.id }).get();
    db.insert(categoryTranslations).values({ categoryId: id, locale: 'vi', name: 'A' }).run();
    db.delete(categories).where(eq(categories.id, id)).run();
    expect(db.select().from(categoryTranslations).all()).toHaveLength(0);
  });

  it('refuses to delete a category that still has menu items', () => {
    const db = getDb();
    const { id } = db.insert(categories).values({ slug: 'b' }).returning({ id: categories.id }).get();
    db.insert(menuItems).values({ categoryId: id, price: 1000 }).run();
    expect(() => db.delete(categories).where(eq(categories.id, id)).run()).toThrow();
  });

  it('rejects duplicate category slugs', () => {
    const db = getDb();
    db.insert(categories).values({ slug: 'dup' }).run();
    expect(() => db.insert(categories).values({ slug: 'dup' }).run()).toThrow();
  });
});
