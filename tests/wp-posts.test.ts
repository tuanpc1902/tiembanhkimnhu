import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import sharp from 'sharp';
import { resetDbForTests } from '@/db/client';
import { getPostBySlug, listPosts } from '@/lib/content/posts';
import { importPosts, mapWpPost, type PostImportRecord, type WpPost } from '@/lib/import/wp-posts';

const wp = (over: Partial<WpPost> = {}): WpPost => ({
  slug: 'banh-kem-than-tai',
  date_gmt: '2026-02-22T07:42:29',
  title: { rendered: 'Bánh Kem Thần Tài &#8211; Mở Hàng' },
  excerpt: { rendered: '<p>Người kinh doanh ai cũng hiểu&hellip;</p>\n' },
  content: { rendered: '<p>Bánh kem Thần Tài là lời khởi đầu may mắn cho ngày mở hàng đầu năm.</p>' },
  ...over,
});

describe('mapWpPost', () => {
  it('maps slug, UTC publish time, decoded title, plain excerpt and Markdown body', () => {
    const r = mapWpPost(wp());
    expect(r).toMatchObject({
      slug: 'banh-kem-than-tai',
      title: 'Bánh Kem Thần Tài – Mở Hàng',
      excerpt: 'Người kinh doanh ai cũng hiểu…',
      body: 'Bánh kem Thần Tài là lời khởi đầu may mắn cho ngày mở hàng đầu năm.',
      publishedAt: Date.UTC(2026, 1, 22, 7, 42, 29),
      coverUrl: null,
      include: true,
    });
  });

  it('uses the featured image as the cover, else the first image in the body', () => {
    const featured = mapWpPost(wp({ _embedded: { 'wp:featuredmedia': [{ source_url: 'https://x.vn/cover.jpg' }] } }));
    expect(featured.coverUrl).toBe('https://x.vn/cover.jpg');
    const fromBody = mapWpPost(wp({ content: { rendered: '<p>Đoạn mở đầu đủ dài để không bị coi là trống.</p><img src="https://x.vn/first.jpg" alt="">' } }));
    expect(fromBody.coverUrl).toBe('https://x.vn/first.jpg');
  });

  it('drops the auto-generated table of contents', () => {
    const r = mapWpPost(wp({ content: { rendered: '<div id="ez-toc-container" class="ez-toc-v2 ez-toc-container"><p>Mục lục nội dung</p><ul><li><a href="#a">A</a></li></ul></div><p>Nội dung bài viết thật ở đây, đủ dài.</p>' } }));
    expect(r.body).toBe('Nội dung bài viết thật ở đây, đủ dài.');
  });

  it('builds an excerpt from the body when WordPress has none, and excludes empty posts', () => {
    const r = mapWpPost(wp({ excerpt: { rendered: '' } }));
    expect(r.excerpt.startsWith('Bánh kem Thần Tài')).toBe(true);
    const empty = mapWpPost(wp({ content: { rendered: '' } }));
    expect(empty.include).toBe(false);
    expect(empty.warning).toBeTruthy();
  });

  it('removes the trailing read-more label from excerpts', () => {
    expect(mapWpPost(wp({ excerpt: { rendered: '<p>Người thợ hay Xem thêm</p>' } })).excerpt).toBe('Người thợ hay');
    expect(mapWpPost(wp({ excerpt: { rendered: '<p>Tóm tắt [&hellip;]</p>' } })).excerpt).toBe('Tóm tắt');
  });

  it('marks unusable slugs so a redirect target cannot be wrong', () => {
    expect(mapWpPost(wp({ slug: 'bài viết có dấu' })).include).toBe(false);
  });
});

describe('importPosts', () => {
  const rec = (over: Partial<PostImportRecord> = {}): PostImportRecord => ({
    slug: 'a-post', title: 'Bài A', excerpt: 'Tóm tắt', body: 'Nội dung bài viết A đủ dài.', publishedAt: Date.UTC(2026, 0, 5), coverUrl: null, include: true, ...over,
  });
  let png: Uint8Array;
  beforeAll(async () => {
    png = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: '#a37' } }).png().toBuffer());
  });
  beforeEach(() => resetDbForTests());

  it('publishes posts with the original slug and date, cover photo and rewritten body images', async () => {
    const res = await importPosts(
      [rec({ coverUrl: 'https://x.vn/c.jpg', body: 'Có ảnh bên dưới nhé.\n\n![a](https://x.vn/a.jpg)' })],
      { downloadImage: async () => png },
    );
    expect(res).toEqual({ imported: 1, skipped: 0, imageFailures: 0 });
    const post = getPostBySlug('vi', 'a-post')!;
    expect(post.title).toBe('Bài A');
    expect(post.publishedAt).toBe(Date.UTC(2026, 0, 5));
    expect(post.coverImage).toMatch(/\.webp$/);
    expect(post.body).toMatch(/\(\/uploads\/\d{4}\/\d{2}\/[0-9a-f]{16}\.webp\)/);
  });

  it('is idempotent: a slug that already exists is skipped, excluded records are skipped', async () => {
    const deps = { downloadImage: async () => png };
    await importPosts([rec()], deps);
    const again = await importPosts([rec(), rec({ slug: 'other', include: false })], deps);
    expect(again).toEqual({ imported: 0, skipped: 2, imageFailures: 0 });
    expect(listPosts('vi')).toHaveLength(1);
  });

  it('still imports when a photo cannot be downloaded', async () => {
    const res = await importPosts([rec({ coverUrl: 'https://x.vn/c.jpg' })], { downloadImage: async () => { throw new Error('404'); } });
    expect(res).toEqual({ imported: 1, skipped: 0, imageFailures: 1 });
    expect(getPostBySlug('vi', 'a-post')!.coverImage).toBeNull();
  });

  it('downloads each distinct image once, however many posts use it, with a bounded number in flight', async () => {
    let calls = 0;
    let inFlight = 0;
    let peak = 0;
    const downloadImage = async () => {
      calls++;
      peak = Math.max(peak, ++inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return png;
    };
    const shared = { coverUrl: 'https://x.vn/shared.jpg', body: 'Bài có ảnh dùng chung.\n\n![a](https://x.vn/shared.jpg)\n\n![b](https://x.vn/b.jpg)' };
    const res = await importPosts([rec({ slug: 'p1', ...shared }), rec({ slug: 'p2', ...shared }), rec({ slug: 'p3', ...shared })], { downloadImage, concurrency: 2 });
    expect(res.imported).toBe(3);
    expect(calls).toBe(2);
    expect(peak).toBe(2);
  });

  it('keeps the exact slug even when the title would slugify differently', async () => {
    await importPosts([rec({ slug: 'valentine-sat-tet-yeu-dau-nam', title: 'Khác hẳn' })], { downloadImage: async () => png });
    expect(getPostBySlug('vi', 'valentine-sat-tet-yeu-dau-nam')).toBeDefined();
  });
});
