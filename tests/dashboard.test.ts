import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { saveCategory } from '@/lib/content/categories';
import { saveMenuItem } from '@/lib/content/menu';
import { savePost } from '@/lib/content/posts';
import { addGalleryImage } from '@/lib/content/gallery';
import { getDashboard } from '@/lib/content/dashboard';
import { markMessageRead, saveMessage } from '@/lib/content/messages';

let cat: number;

const item = (vi: string, over: { en?: string; image?: string | null; isAvailable?: boolean; isFeatured?: boolean } = {}) =>
  saveMenuItem({
    categoryId: cat,
    price: 1000,
    image: over.image ?? null,
    isAvailable: over.isAvailable ?? true,
    isFeatured: over.isFeatured ?? false,
    text: { vi: { name: vi, description: '' }, en: { name: over.en ?? '', description: '' } },
  });

beforeEach(() => {
  resetDbForTests();
  cat = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'A' }, en: { name: '' } } });
});

describe('getDashboard', () => {
  it('counts unread contact messages', () => {
    const msg = { name: 'Lan', phone: '0344777818', email: '', message: 'Cho mình hỏi giá bánh', locale: 'vi' };
    const a = saveMessage(msg);
    saveMessage(msg);
    expect(getDashboard().unreadMessages).toBe(2);
    markMessageRead(a, true);
    expect(getDashboard().unreadMessages).toBe(1);
  });

  it('is all zeros on an empty database', () => {
    const d = getDashboard();
    expect(d.menu).toEqual({ total: 0, unavailable: 0, featured: 0, withoutPhoto: 0, withoutEnglish: 0 });
    expect(d.posts).toEqual({ published: 0, drafts: 0 });
    expect(d.unreadMessages).toBe(0);
    expect(d.galleryImages).toBe(0);
    expect(d.categories).toBe(1);
    expect(d.itemsWithoutEnglish).toEqual([]);
    expect(d.itemsWithoutPhoto).toEqual([]);
  });

  it('counts items, gaps and posts', () => {
    const a = item('Có tiếng Anh', { en: 'With English', image: '2026/09/0000000000000001.webp', isFeatured: true });
    const b = item('Thiếu tiếng Anh');
    item('Tạm hết', { en: '   ', isAvailable: false });
    savePost({ coverImage: null, status: 'published', text: { vi: { title: 'Đã đăng', excerpt: '', body: '' }, en: { title: '', excerpt: '', body: '' } } });
    savePost({ coverImage: null, status: 'draft', text: { vi: { title: 'Nháp', excerpt: '', body: '' }, en: { title: '', excerpt: '', body: '' } } });
    addGalleryImage('2026/09/0000000000000002.webp');

    const d = getDashboard();
    expect(d.menu).toEqual({ total: 3, unavailable: 1, featured: 1, withoutPhoto: 2, withoutEnglish: 2 });
    expect(d.posts).toEqual({ published: 1, drafts: 1 });
    expect(d.galleryImages).toBe(1);
    expect(d.itemsWithoutEnglish.map((i) => i.id)).toContain(b);
    expect(d.itemsWithoutEnglish.map((i) => i.id)).not.toContain(a);
    expect(d.itemsWithoutPhoto.map((i) => i.name)).toEqual(['Thiếu tiếng Anh', 'Tạm hết']);
  });

  it('lists at most 8 items per gap list but counts them all', () => {
    for (let i = 0; i < 12; i++) item(`Món ${i}`);
    const d = getDashboard();
    expect(d.menu.withoutEnglish).toBe(12);
    expect(d.itemsWithoutEnglish).toHaveLength(8);
    expect(d.itemsWithoutPhoto).toHaveLength(8);
  });
});
