import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { posts } from '@/db/schema';
import { savePost } from '@/lib/content/posts';
import { saveImage } from '@/lib/uploads/process';
import { extractImageUrls, htmlToMarkdown, rewriteImageUrls } from './wp-pages';
import { stripHtml } from './wordpress';

export type WpPost = {
  slug: string;
  date_gmt: string;
  title: { rendered: string };
  excerpt: { rendered: string };
  content: { rendered: string };
  _embedded?: { 'wp:featuredmedia'?: Array<{ source_url?: string }> };
};

export type PostImportRecord = {
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  publishedAt: number;
  coverUrl: string | null;
  include: boolean;
  warning?: string;
};

const MIN_BODY = 20;
const EXCERPT_MAX = 300;
/** The slug becomes the new address; anything else would break the redirect from the old one. */
const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

function excerptFrom(wpExcerpt: string, body: string): string {
  // WordPress themes append "[…]" or a "Xem thêm" / "Read more" label to auto-excerpts.
  const fromWp = stripHtml(wpExcerpt).replace(/\s*(?:\[…\]|xem thêm|đọc thêm|read more)\s*$/i, '').trim();
  const text = fromWp || body.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#*_>`\\-]/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length > EXCERPT_MAX ? `${text.slice(0, EXCERPT_MAX - 1).trimEnd()}…` : text;
}

export function mapWpPost(post: WpPost): PostImportRecord {
  const body = htmlToMarkdown(post.content.rendered);
  const featured = post._embedded?.['wp:featuredmedia']?.[0]?.source_url;
  const record: PostImportRecord = {
    slug: post.slug,
    title: stripHtml(post.title.rendered),
    excerpt: excerptFrom(post.excerpt.rendered, body),
    body,
    publishedAt: Date.parse(`${post.date_gmt}Z`),
    coverUrl: featured || extractImageUrls(body)[0] || null,
    include: true,
  };
  if (!SLUG_RE.test(post.slug)) {
    record.include = false;
    record.warning = 'Đường dẫn (slug) không hợp lệ, không thể giữ nguyên địa chỉ cũ.';
  } else if (body.length < MIN_BODY) {
    record.include = false;
    record.warning = 'Nội dung trống sau khi chuyển đổi (empty after conversion): nhập tay trong admin.';
  }
  return record;
}

const slugExists = (slug: string): boolean => !!getDb().select({ id: posts.id }).from(posts).where(eq(posts.slug, slug)).get();

export type PostImportResult = { imported: number; skipped: number; imageFailures: number };

/**
 * Publishes the included records under their original slug and date, downloading the cover and embedded images.
 * A slug that already exists is skipped, so the import can be re-run safely.
 */
export async function importPosts(
  records: PostImportRecord[],
  deps: { downloadImage: (url: string) => Promise<Uint8Array>; concurrency?: number },
): Promise<PostImportResult> {
  const result: PostImportResult = { imported: 0, skipped: 0, imageFailures: 0 };
  const pending = records.filter((r) => r.include && !slugExists(r.slug));

  // One download per distinct image, a few at a time: the old blog has thousands of photos.
  const urls = [...new Set(pending.flatMap((r) => [...(r.coverUrl ? [r.coverUrl] : []), ...extractImageUrls(r.body)]))];
  const stored = new Map<string, string | null>();
  let next = 0;
  const worker = async () => {
    while (next < urls.length) {
      const url = urls[next++];
      try {
        stored.set(url, await saveImage(await deps.downloadImage(url)));
      } catch {
        stored.set(url, null);
        result.imageFailures++;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, deps.concurrency ?? 1) }, worker));

  for (const r of records) {
    if (!r.include || slugExists(r.slug)) {
      result.skipped++;
      continue;
    }
    const cover = r.coverUrl ? (stored.get(r.coverUrl) ?? null) : null;
    const map = new Map<string, string>();
    for (const url of extractImageUrls(r.body)) {
      const rel = stored.get(url);
      if (rel) map.set(url, `/uploads/${rel}`);
    }
    savePost({
      slug: r.slug,
      coverImage: cover,
      status: 'published',
      publishedAt: r.publishedAt,
      text: {
        vi: { title: r.title, excerpt: r.excerpt, body: rewriteImageUrls(r.body, map) },
        en: { title: '', excerpt: '', body: '' },
      },
    });
    result.imported++;
  }
  return result;
}
