import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { galleryImages, menuItems, posts } from '@/db/schema';
import { deleteImage } from './process';

/** Uploads are content-addressed: identical photos share one file, so several rows may reference it. */
export function isImageReferenced(rel: string): boolean {
  const db = getDb();
  return (
    !!db.select({ id: menuItems.id }).from(menuItems).where(eq(menuItems.image, rel)).get() ||
    !!db.select({ id: posts.id }).from(posts).where(eq(posts.coverImage, rel)).get() ||
    !!db.select({ id: galleryImages.id }).from(galleryImages).where(eq(galleryImages.image, rel)).get()
  );
}

/** Deletes the file only when no menu item, post cover or gallery entry still uses it. */
export async function releaseImage(rel: string | null | undefined): Promise<void> {
  if (!rel || isImageReferenced(rel)) return;
  await deleteImage(rel);
}
