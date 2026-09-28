import { and, eq, inArray, like } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { galleryImages, menuItemImages, menuItems, pageTranslations, posts, postTranslations, shopSettings } from '@/db/schema';
import { IMAGE_KEYS } from '@/lib/content/settings';
import { deleteImage } from './process';

/** Uploads are content-addressed: identical photos share one file, so several rows may reference it. */
export function isImageReferenced(rel: string): boolean {
  const db = getDb();
  return (
    !!db.select({ id: menuItems.id }).from(menuItems).where(eq(menuItems.image, rel)).get() ||
    !!db.select({ id: menuItemImages.id }).from(menuItemImages).where(eq(menuItemImages.image, rel)).get() ||
    !!db.select({ id: posts.id }).from(posts).where(eq(posts.coverImage, rel)).get() ||
    // Markdown bodies (imported or pasted) can embed uploads as /uploads/<path>.
    !!db.select({ id: postTranslations.postId }).from(postTranslations).where(like(postTranslations.body, `%/uploads/${rel}%`)).get() ||
    !!db.select({ id: pageTranslations.pageId }).from(pageTranslations).where(like(pageTranslations.body, `%/uploads/${rel}%`)).get() ||
    !!db.select({ id: galleryImages.id }).from(galleryImages).where(eq(galleryImages.image, rel)).get() ||
    !!db.select({ key: shopSettings.key }).from(shopSettings).where(and(inArray(shopSettings.key, [...IMAGE_KEYS]), eq(shopSettings.value, rel))).get()
  );
}

/** Deletes the file only when no menu item, post cover, page/post body, gallery entry, hero image, logo or favicon still uses it. */
export async function releaseImage(rel: string | null | undefined): Promise<void> {
  if (!rel || isImageReferenced(rel)) return;
  await deleteImage(rel);
}
