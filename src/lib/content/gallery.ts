import { asc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { galleryImages, galleryImageTranslations } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import type { Locale } from '@/lib/i18n/locales';
import { isUploadPath } from '@/lib/uploads/path';
import { normalizeTranslations, toTranslationInput, ValidationError, type TranslationInput } from './translations';

const FIELDS = ['caption'] as const;

export type LocalizedGalleryImage = { id: number; image: string; caption: string };

export function addGalleryImage(image: string): number {
  if (!isUploadPath(image)) throw new ValidationError('Ảnh không hợp lệ.');
  const db = getDb();
  const max = db.select({ m: sql<number>`coalesce(max(${galleryImages.sortOrder}), 0)` }).from(galleryImages).get()?.m ?? 0;
  return db.insert(galleryImages).values({ image, sortOrder: max + 1 }).returning({ id: galleryImages.id }).get().id;
}

export function listGallery(locale: Locale): LocalizedGalleryImage[] {
  const db = getDb();
  const trans = db.select().from(galleryImageTranslations).all();
  return db
    .select()
    .from(galleryImages)
    .orderBy(asc(galleryImages.sortOrder), asc(galleryImages.id))
    .all()
    .map((g) => ({ id: g.id, image: g.image, ...localize(trans.filter((t) => t.galleryImageId === g.id), locale, FIELDS) }));
}

export function listGalleryAdmin(): Array<{ id: number; image: string; caption: TranslationInput<'caption'> }> {
  const db = getDb();
  const trans = db.select().from(galleryImageTranslations).all();
  return db
    .select()
    .from(galleryImages)
    .orderBy(asc(galleryImages.sortOrder), asc(galleryImages.id))
    .all()
    .map((g) => ({ id: g.id, image: g.image, caption: toTranslationInput(trans.filter((t) => t.galleryImageId === g.id), FIELDS) }));
}

export function saveGalleryCaption(id: number, caption: TranslationInput<'caption'>): void {
  // Captions are optional in both languages, so nothing is required.
  const rows = normalizeTranslations(caption, FIELDS, [], 'Chú thích').filter((r) => r.caption !== '');
  getDb().transaction((tx) => {
    if (!tx.select({ id: galleryImages.id }).from(galleryImages).where(eq(galleryImages.id, id)).get()) {
      throw new ValidationError('Ảnh này đã bị xoá ở nơi khác. Hãy tải lại trang.');
    }
    tx.delete(galleryImageTranslations).where(eq(galleryImageTranslations.galleryImageId, id)).run();
    if (rows.length) tx.insert(galleryImageTranslations).values(rows.map((r) => ({ galleryImageId: id, locale: r.locale, caption: r.caption }))).run();
  });
}

export function deleteGalleryImage(id: number): string | null {
  const db = getDb();
  const row = db.select({ image: galleryImages.image }).from(galleryImages).where(eq(galleryImages.id, id)).get();
  db.delete(galleryImages).where(eq(galleryImages.id, id)).run();
  return row?.image ?? null;
}

export function reorderGallery(ids: number[]): void {
  getDb().transaction((tx) => {
    ids.forEach((id, i) => tx.update(galleryImages).set({ sortOrder: i }).where(eq(galleryImages.id, id)).run());
  });
}
