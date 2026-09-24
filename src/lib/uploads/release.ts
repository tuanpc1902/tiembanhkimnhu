import { and, eq, like } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { galleryImages, menuItemImages, menuItems, pageTranslations, posts, postTranslations, shopSettings } from '@/db/schema';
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
    !!db.select({ key: shopSettings.key }).from(shopSettings).where(and(eq(shopSettings.key, 'heroImage'), eq(shopSettings.value, rel))).get()
  );
}

/** Deletes the file only when no menu item, post cover, page/post body, gallery entry or hero image still uses it. */
export async function releaseImage(rel: string | null | undefined): Promise<void> {
  if (!rel || isImageReferenced(rel)) return;
  await deleteImage(rel);
}
