import { desc, eq, inArray } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { posts, postTranslations } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import type { Locale } from '@/lib/i18n/locales';
import { foldText, uniqueSlug } from '@/lib/slug';
import { isUploadPath } from '@/lib/uploads/path';
import { normalizeTranslations, toTranslationInput, ValidationError, type TranslationInput } from './translations';

const FIELDS = ['title', 'excerpt', 'body'] as const;
/** Old WordPress addresses reach 86 characters and must survive the move unchanged. */
const POST_SLUG_MAX = 200;

export type PostInput = {
  id?: number;
  slug?: string;
  coverImage: string | null;
  status: 'draft' | 'published';
  publishedAt?: number | null;
  text: TranslationInput<'title' | 'excerpt' | 'body'>;
};

export type LocalizedPost = {
  id: number;
  slug: string;
  coverImage: string | null;
  status: 'draft' | 'published';
  publishedAt: number | null;
  title: string;
  excerpt: string;
  body: string;
};

const visible = (p: { status: string; publishedAt: number | null }, now: number) =>
  p.status === 'published' && p.publishedAt !== null && p.publishedAt <= now;

export function savePost(input: PostInput, now = Date.now()): number {
  if (input.coverImage !== null && !isUploadPath(input.coverImage)) throw new ValidationError('Ảnh bìa không hợp lệ.');
  const rows = normalizeTranslations(input.text, FIELDS, ['title'], 'Bài viết');
  return getDb().transaction((tx) => {
    const existing = input.id !== undefined ? tx.select().from(posts).where(eq(posts.id, input.id)).get() : undefined;
    if (input.id !== undefined && !existing) throw new ValidationError('Bài viết này đã bị xoá ở nơi khác. Hãy tải lại trang.');
    const publishedAt =
      input.status === 'published' ? (input.publishedAt ?? existing?.publishedAt ?? now) : (existing?.publishedAt ?? null);
    let id = input.id;
    if (existing && id !== undefined) {
      tx.update(posts).set({ coverImage: input.coverImage, status: input.status, publishedAt }).where(eq(posts.id, id)).run();
    } else {
      const slug = uniqueSlug(
        input.slug || rows[0].title,
        (s) => !!tx.select({ id: posts.id }).from(posts).where(eq(posts.slug, s)).get(),
        POST_SLUG_MAX,
      );
      id = tx.insert(posts).values({ slug, coverImage: input.coverImage, status: input.status, publishedAt }).returning({ id: posts.id }).get().id;
    }
    tx.delete(postTranslations).where(eq(postTranslations.postId, id)).run();
    tx.insert(postTranslations)
      .values(rows.map((r) => ({ postId: id as number, locale: r.locale, title: r.title, excerpt: r.excerpt, body: r.body })))
      .run();
    return id;
  });
}

function toLocalized(p: typeof posts.$inferSelect, trans: Array<typeof postTranslations.$inferSelect>, locale: Locale): LocalizedPost {
  return {
    id: p.id,
    slug: p.slug,
    coverImage: p.coverImage,
    status: p.status,
    publishedAt: p.publishedAt,
    ...localize(trans.filter((t) => t.postId === p.id), locale, FIELDS),
  };
}

export type PostSummary = Omit<LocalizedPost, 'body'>;
export type PostListOptions = { publishedOnly?: boolean; limit?: number; offset?: number };

function matching(opts: { publishedOnly?: boolean }, now: number) {
  const list = getDb().select().from(posts).orderBy(desc(posts.publishedAt), desc(posts.id)).all();
  return opts.publishedOnly ? list.filter((p) => visible(p, now)) : list;
}

/** Newest first. Summaries leave out the body: imported posts can be very large and lists never show it. */
export function listPosts(locale: Locale, opts: PostListOptions = {}, now = Date.now()): PostSummary[] {
  const offset = opts.offset ?? 0;
  const page = matching(opts, now).slice(offset, opts.limit ? offset + opts.limit : undefined);
  if (page.length === 0) return [];
  const trans = getDb()
    .select({ postId: postTranslations.postId, locale: postTranslations.locale, title: postTranslations.title, excerpt: postTranslations.excerpt })
    .from(postTranslations)
    .where(inArray(postTranslations.postId, page.map((p) => p.id)))
    .all();
  return page.map((p) => {
    const { title, excerpt } = localize(trans.filter((t) => t.postId === p.id), locale, ['title', 'excerpt'] as const);
    return { id: p.id, slug: p.slug, coverImage: p.coverImage, status: p.status, publishedAt: p.publishedAt, title, excerpt };
  });
}

export function countPosts(opts: { publishedOnly?: boolean } = {}, now = Date.now()): number {
  return matching(opts, now).length;
}

export function getPostBySlug(locale: Locale, slug: string, now = Date.now()): LocalizedPost | undefined {
  const db = getDb();
  const p = db.select().from(posts).where(eq(posts.slug, slug)).get();
  if (!p || !visible(p, now)) return undefined;
  return toLocalized(p, db.select().from(postTranslations).where(eq(postTranslations.postId, p.id)).all(), locale);
}

export function getPostForEdit(id: number) {
  const db = getDb();
  const p = db.select().from(posts).where(eq(posts.id, id)).get();
  if (!p) return undefined;
  return { ...p, text: toTranslationInput(db.select().from(postTranslations).where(eq(postTranslations.postId, id)).all(), FIELDS) };
}

export function deletePost(id: number): string | null {
  const db = getDb();
  const row = db.select({ cover: posts.coverImage }).from(posts).where(eq(posts.id, id)).get();
  db.delete(posts).where(eq(posts.id, id)).run();
  return row?.cover ?? null;
}

/** Published posts whose title or excerpt contains every word of the query (accents and case ignored), newest first. */
export function searchPosts(locale: Locale, query: string, limit = 20, now = Date.now()): PostSummary[] {
  const words = foldText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return listPosts(locale, { publishedOnly: true }, now)
    .filter((p) => {
      const hay = foldText(`${p.title} ${p.excerpt}`);
      return words.every((w) => hay.includes(w));
    })
    .slice(0, limit);
}
