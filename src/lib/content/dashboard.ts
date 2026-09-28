import { asc } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { categories, galleryImages, menuItemTranslations, menuItems, posts } from '@/db/schema';

import { countNewOrders } from '@/lib/orders';
import { countUnreadMessages } from './messages';

const LIST_LIMIT = 8;

export type Dashboard = {
  menu: { total: number; unavailable: number; featured: number; withoutPhoto: number; withoutEnglish: number };
  posts: { published: number; drafts: number };
  galleryImages: number;
  categories: number;
  unreadMessages: number;
  newOrders: number;
  itemsWithoutEnglish: Array<{ id: number; name: string }>;
  itemsWithoutPhoto: Array<{ id: number; name: string }>;
};

/** Numbers and to-do lists for the admin overview. */
export function getDashboard(): Dashboard {
  const db = getDb();
  const items = db.select().from(menuItems).orderBy(asc(menuItems.sortOrder), asc(menuItems.id)).all();
  const trans = db.select().from(menuItemTranslations).all();
  const nameIn = (id: number, locale: string) => trans.find((t) => t.menuItemId === id && t.locale === locale)?.name.trim() ?? '';

  const withoutEnglish = items.filter((i) => nameIn(i.id, 'en') === '');
  const withoutPhoto = items.filter((i) => !i.image);
  const label = (i: { id: number }) => ({ id: i.id, name: nameIn(i.id, 'vi') });

  const allPosts = db.select({ status: posts.status }).from(posts).all();
  return {
    menu: {
      total: items.length,
      unavailable: items.filter((i) => !i.isAvailable).length,
      featured: items.filter((i) => i.isFeatured).length,
      withoutPhoto: withoutPhoto.length,
      withoutEnglish: withoutEnglish.length,
    },
    posts: {
      published: allPosts.filter((p) => p.status === 'published').length,
      drafts: allPosts.filter((p) => p.status === 'draft').length,
    },
    galleryImages: db.select({ id: galleryImages.id }).from(galleryImages).all().length,
    categories: db.select({ id: categories.id }).from(categories).all().length,
    unreadMessages: countUnreadMessages(),
    newOrders: countNewOrders(),
    itemsWithoutEnglish: withoutEnglish.slice(0, LIST_LIMIT).map(label),
    itemsWithoutPhoto: withoutPhoto.slice(0, LIST_LIMIT).map(label),
  };
}
