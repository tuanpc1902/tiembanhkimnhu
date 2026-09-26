import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { saveCategory } from '@/lib/content/categories';
import { saveMenuItem } from '@/lib/content/menu';
import { savePage } from '@/lib/content/pages';
import { savePost } from '@/lib/content/posts';
import { alternatesFor, localBusinessJsonLd } from '@/lib/seo';
import sitemap from '@/app/sitemap';

const SITE = 'https://tiembanhkimnhu.com/';

describe('alternatesFor', () => {
  it('gives the canonical URL of this language and links to every language plus x-default', () => {
    expect(alternatesFor(SITE, 'en', '/menu')).toEqual({
      canonical: 'https://tiembanhkimnhu.com/en/menu',
      languages: { vi: 'https://tiembanhkimnhu.com/vi/menu', en: 'https://tiembanhkimnhu.com/en/menu', 'x-default': 'https://tiembanhkimnhu.com/vi/menu' },
    });
  });

  it('handles the home page', () => {
    expect(alternatesFor(SITE, 'vi', '').canonical).toBe('https://tiembanhkimnhu.com/vi');
  });
});

describe('localBusinessJsonLd', () => {
  const settings = { phone: '0344 777 818', email: 'a@b.vn', address: '30A Nguyễn Thái Học, Tây Ninh', facebook: 'https://facebook.com/x', facebookBao: '', tiktok: '', zalo: '', heroImage: '' };

  it('describes the shop with only the details that are filled in', () => {
    const ld = localBusinessJsonLd(SITE, 'vi', 'Tiệm Bánh Kim Như', settings);
    expect(ld).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Bakery',
      name: 'Tiệm Bánh Kim Như',
      url: 'https://tiembanhkimnhu.com/vi',
      telephone: '0344 777 818',
      email: 'a@b.vn',
      address: { '@type': 'PostalAddress', streetAddress: '30A Nguyễn Thái Học, Tây Ninh', addressCountry: 'VN' },
      sameAs: ['https://facebook.com/x'],
    });
    expect(ld).not.toHaveProperty('image');
  });

  it('leaves out empty fields and uses the hero photo when there is one', () => {
    const ld = localBusinessJsonLd(SITE, 'en', 'Shop', { ...settings, phone: '', email: '', address: '', facebook: '', heroImage: '2026/09/0123456789abcdef.webp' });
    expect(ld).not.toHaveProperty('telephone');
    expect(ld).not.toHaveProperty('address');
    expect(ld).not.toHaveProperty('sameAs');
    expect(ld.image).toBe('https://tiembanhkimnhu.com/uploads/2026/09/0123456789abcdef.webp');
  });

  it('names the logo when the owner has uploaded one', () => {
    expect(localBusinessJsonLd(SITE, 'vi', 'Shop', { ...settings, logo: '2026/09/aaaaaaaaaaaaaaaa.webp' }).logo).toBe('https://tiembanhkimnhu.com/uploads/2026/09/aaaaaaaaaaaaaaaa.webp');
    expect(localBusinessJsonLd(SITE, 'vi', 'Shop', settings)).not.toHaveProperty('logo');
  });
});

describe('sitemap', () => {
  beforeEach(() => resetDbForTests());

  it('lists item pages, info pages and posts in both languages, with language alternates', () => {
    const cat = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh' }, en: { name: '' } } });
    const item = saveMenuItem({ categoryId: cat, price: 1, image: null, isAvailable: true, isFeatured: false, text: { vi: { name: 'A', description: '' }, en: { name: '', description: '' } } });
    savePage('returns', { vi: { title: 'Đổi trả', body: 'x' }, en: { title: '', body: '' } });
    savePost({ coverImage: null, status: 'published', text: { vi: { title: 'Tin', excerpt: '', body: 'x' }, en: { title: '', excerpt: '', body: '' } } });
    const urls = sitemap().map((e) => e.url);
    for (const l of ['vi', 'en']) {
      expect(urls.some((u) => u.endsWith(`/${l}/menu/${item}`))).toBe(true);
      expect(urls.some((u) => u.endsWith(`/${l}/p/returns`))).toBe(true);
      expect(urls.some((u) => u.includes(`/${l}/news/tin`))).toBe(true);
    }
    const entry = sitemap().find((e) => e.url.endsWith(`/vi/menu/${item}`));
    expect(entry?.alternates?.languages).toMatchObject({ vi: expect.stringContaining('/vi/menu/'), en: expect.stringContaining('/en/menu/') });
  });

  it('leaves out basket, search and hidden-category items', () => {
    const hidden = saveCategory({ parentId: null, isSeasonal: false, isActive: false, name: { vi: { name: 'Ẩn' }, en: { name: '' } } });
    const item = saveMenuItem({ categoryId: hidden, price: 1, image: null, isAvailable: true, isFeatured: false, text: { vi: { name: 'X', description: '' }, en: { name: '', description: '' } } });
    const urls = sitemap().map((e) => e.url);
    expect(urls.some((u) => u.includes('/basket') || u.includes('/search'))).toBe(false);
    expect(urls.some((u) => u.endsWith(`/menu/${item}`))).toBe(false);
  });
});
