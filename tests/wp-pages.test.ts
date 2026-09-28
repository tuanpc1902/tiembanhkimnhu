import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import sharp from 'sharp';
import { resetDbForTests } from '@/db/client';
import { getPage, savePage } from '@/lib/content/pages';
import { htmlToMarkdown, importPages, mapWpPage, WP_PAGE_KEYS, extractImageUrls, rewriteImageUrls, type PageImportRecord } from '@/lib/import/wp-pages';
import { PAGE_KEYS } from '@/lib/content/page-keys';

describe('htmlToMarkdown', () => {
  it('converts headings, paragraphs, lists and links; the page title h1 becomes h2', () => {
    const md = htmlToMarkdown('<h1>Chính sách</h1><p>Xin <strong>chào</strong> <a href="https://x.vn/a">liên kết</a></p><ul><li>Một</li><li>Hai</li></ul>');
    expect(md).toContain('## Chính sách');
    expect(md).toContain('Xin **chào** [liên kết](https://x.vn/a)');
    expect(md).toMatch(/^-\s+Một$/m);
    expect(md).toMatch(/^-\s+Hai$/m);
  });

  it('drops styles, scripts, forms, iframes and WooCommerce widgets, keeping the real text', () => {
    const md = htmlToMarkdown(
      '<style>.a{color:red}</style><script>alert(1)</script><form><input name=x></form><iframe src="https://evil.example"></iframe>' +
        '<ul class="wc_payment_methods"><li>Chuyển khoản ngân hàng</li></ul><p>Nội dung thật</p>',
    );
    expect(md).toBe('Nội dung thật');
  });

  it('removes span wrappers and non-breaking spaces and collapses blank lines', () => {
    const md = htmlToMarkdown('<p><span style="font-size:100%">Xin&nbsp;chào</span></p>\n\n\n<p>Hai</p>');
    expect(md).toBe('Xin chào\n\nHai');
  });

  it('keeps images with their alt text', () => {
    expect(htmlToMarkdown('<p><img src="https://x.vn/a.jpg" alt="Giấy phép" width="10"></p>')).toBe('![Giấy phép](https://x.vn/a.jpg)');
  });

  it('never emits javascript: links', () => {
    expect(htmlToMarkdown('<a href="javascript:alert(1)">x</a>')).not.toContain('javascript:');
  });
});

describe('image helpers', () => {
  const md = '![a](https://x.vn/1.jpg)\n\ntext ![b](https://x.vn/2.png "t") and ![c](/local.webp)';
  it('lists only remote image URLs, once each', () => {
    expect(extractImageUrls(md + '\n![a](https://x.vn/1.jpg)')).toEqual(['https://x.vn/1.jpg', 'https://x.vn/2.png']);
  });
  it('rewrites the mapped URLs and leaves the rest', () => {
    const out = rewriteImageUrls(md, new Map([['https://x.vn/1.jpg', '/uploads/2026/09/aaaaaaaaaaaaaaaa.webp']]));
    expect(out).toContain('![a](/uploads/2026/09/aaaaaaaaaaaaaaaa.webp)');
    expect(out).toContain('https://x.vn/2.png');
  });
});

describe('mapWpPage', () => {
  it('maps the old policy and service slugs onto page keys and ignores shop pages', () => {
    expect(WP_PAGE_KEYS['chinh-sach']).toBe('returns');
    expect(WP_PAGE_KEYS['tuyen-dung-viec-lam']).toBe('careers');
    for (const key of Object.values(WP_PAGE_KEYS)) expect(PAGE_KEYS).toContain(key);
    expect(mapWpPage({ slug: 'gio-hang', title: { rendered: 'Giỏ hàng' }, content: { rendered: '<p>x</p>' } })).toBeNull();
  });

  it('produces a record with a decoded title and markdown body', () => {
    const rec = mapWpPage({ slug: 'chinh-sach', title: { rendered: 'Chính sách đổi trả &#8211; VN' }, content: { rendered: '<p>Đổi trả trong vòng 48 giờ kể từ khi nhận hàng</p>' } });
    expect(rec).toMatchObject({
      key: 'returns',
      sourceSlug: 'chinh-sach',
      title: 'Chính sách đổi trả – VN',
      body: 'Đổi trả trong vòng 48 giờ kể từ khi nhận hàng',
      include: true,
    });
  });

  it('flags pages whose conversion left almost nothing', () => {
    const rec = mapWpPage({ slug: 'chinh-sach-bao-mat', title: { rendered: 'x' }, content: { rendered: '<style>a{}</style>' } });
    expect(rec?.include).toBe(false);
    expect(rec?.warning).toMatch(/trống|empty/i);
  });
});

describe('importPages', () => {
  const rec = (over: Partial<PageImportRecord> = {}): PageImportRecord => ({
    key: 'returns', sourceSlug: 'chinh-sach', title: 'Chính sách đổi trả', body: 'Đổi trả trong vòng 48 giờ kể từ khi nhận hàng', include: true, ...over,
  });
  let png: Uint8Array;
  beforeAll(async () => {
    png = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: '#c99a18' } }).png().toBuffer());
  });
  beforeEach(() => resetDbForTests());

  it('saves included records as Vietnamese pages', async () => {
    const res = await importPages([rec(), rec({ key: 'privacy', include: false })], { downloadImage: async () => png });
    expect(res).toEqual({ imported: 1, skipped: 1, imageFailures: 0 });
    expect(getPage('vi', 'returns')?.title).toBe('Chính sách đổi trả');
    expect(getPage('vi', 'privacy')).toBeUndefined();
  });

  it('downloads embedded images into uploads and rewrites the links; a failed image keeps its remote link', async () => {
    const body = 'Xem giấy phép bên dưới nhé\n\n![a](https://x.vn/a.jpg)\n\n![b](https://x.vn/b.jpg)';
    const res = await importPages([rec({ body })], {
      downloadImage: async (url) => {
        if (url.endsWith('b.jpg')) throw new Error('404');
        return png;
      },
    });
    expect(res.imageFailures).toBe(1);
    const saved = getPage('vi', 'returns')!.body;
    expect(saved).toMatch(/!\[a\]\(\/uploads\/\d{4}\/\d{2}\/[0-9a-f]{16}\.webp\)/);
    expect(saved).toContain('![b](https://x.vn/b.jpg)');
  });

  it('does not overwrite a page that already has content unless asked, and then keeps its English text', async () => {
    savePage('returns', { vi: { title: 'Cũ', body: 'nội dung cũ' }, en: { title: 'Old', body: 'old body' } });
    expect((await importPages([rec()], { downloadImage: async () => png })).skipped).toBe(1);
    expect(getPage('vi', 'returns')?.title).toBe('Cũ');

    const res = await importPages([rec()], { downloadImage: async () => png, overwrite: true });
    expect(res.imported).toBe(1);
    expect(getPage('vi', 'returns')?.title).toBe('Chính sách đổi trả');
    expect(getPage('en', 'returns')).toMatchObject({ title: 'Old', body: 'old body' });
  });
});

describe('file links that would break at cutover', () => {
  it('warns when a page links to documents hosted on the old WordPress uploads', () => {
    const rec = mapWpPage({
      slug: 'ho-so-cong-bo',
      title: { rendered: 'Hồ sơ' },
      content: { rendered: '<p>Xem hồ sơ chi tiết ngay bên dưới nhé <a href="https://tiembanhkimnhu.com/wp-content/uploads/2026/08/A.pdf">PDF</a></p>' },
    });
    expect(rec?.include).toBe(true);
    expect(rec?.warning).toMatch(/1 .*PDF/);
  });
});

describe('lightbox links', () => {
  it('unwraps a link to a full-size image file, leaving just the image', () => {
    const md = htmlToMarkdown('<p><a href="https://x.vn/wp-content/uploads/a.jpg"><img src="https://x.vn/wp-content/uploads/a-300x200.jpg" alt=""></a></p>');
    expect(md).toBe('![](https://x.vn/wp-content/uploads/a-300x200.jpg)');
  });

  it('keeps ordinary links, including ones that merely mention an image name in a page path', () => {
    expect(htmlToMarkdown('<a href="https://x.vn/tin/anh.jpg.html">bài</a>')).toBe('[bài](https://x.vn/tin/anh.jpg.html)');
    expect(htmlToMarkdown('<a href="https://x.vn/a.pdf">PDF</a>')).toBe('[PDF](https://x.vn/a.pdf)');
  });
});
