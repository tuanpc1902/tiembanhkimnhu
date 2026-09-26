import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import sharp from 'sharp';
import { resetDbForTests } from '@/db/client';
import { saveCategory } from '@/lib/content/categories';
import { saveMenuItem, deleteMenuItem } from '@/lib/content/menu';
import { addGalleryImage, deleteGalleryImage } from '@/lib/content/gallery';
import { getSettingsForEdit, saveSettings } from '@/lib/content/settings';
import { savePage } from '@/lib/content/pages';
import { savePost } from '@/lib/content/posts';
import { saveImage } from '@/lib/uploads/process';
import { resolveUploadPath } from '@/lib/uploads/path';
import { releaseImage } from '@/lib/uploads/release';

const exists = (rel: string) => fs.existsSync(resolveUploadPath(rel)!);

beforeEach(() => {
  resetDbForTests();
});

describe('releaseImage', () => {
  it('keeps a file that another row still uses, and removes it with the last reference', async () => {
    const png = new Uint8Array(await sharp({ create: { width: 10, height: 10, channels: 3, background: '#abc' } }).png().toBuffer());
    const rel = await saveImage(png);
    expect(await saveImage(png)).toBe(rel); // identical uploads share one file

    const categoryId = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'A' }, en: { name: '' } } });
    const itemId = saveMenuItem({
      categoryId, price: 1, image: rel, isAvailable: true, isFeatured: false,
      text: { vi: { name: 'X', description: '' }, en: { name: '', description: '' } },
    });
    const galleryId = addGalleryImage(rel);

    await releaseImage(deleteGalleryImage(galleryId));
    expect(exists(rel)).toBe(true); // still used by the menu item

    await releaseImage(deleteMenuItem(itemId));
    expect(exists(rel)).toBe(false); // last reference gone
  });

  it('does not delete a file that is the shop hero image', async () => {
    const png = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: '#123' } }).png().toBuffer());
    const rel = await saveImage(png);
    const s = getSettingsForEdit();
    s.plain.heroImage = rel;
    saveSettings(s);
    await releaseImage(rel);
    expect(exists(rel)).toBe(true);
    s.plain.heroImage = '';
    saveSettings(s);
    await releaseImage(rel);
    expect(exists(rel)).toBe(false);
  });

  it('does not delete a file that is the shop logo or favicon', async () => {
    for (const key of ['logo', 'favicon'] as const) {
      const png = new Uint8Array(await sharp({ create: { width: 8, height: 8, channels: 3, background: key === 'logo' ? '#345' : '#543' } }).png().toBuffer());
      const rel = await saveImage(png);
      const s = getSettingsForEdit();
      s.plain[key] = rel;
      saveSettings(s);
      await releaseImage(rel);
      expect(exists(rel), key).toBe(true);
      s.plain[key] = '';
      saveSettings(s);
      await releaseImage(rel);
      expect(exists(rel), key).toBe(false);
    }
  });

  it('removes a file nothing references and ignores null', async () => {
    const png = new Uint8Array(await sharp({ create: { width: 9, height: 9, channels: 3, background: '#def' } }).png().toBuffer());
    const rel = await saveImage(png);
    await releaseImage(rel);
    expect(exists(rel)).toBe(false);
    await expect(releaseImage(null)).resolves.toBeUndefined();
  
  });

  it('keeps a file that is embedded in a page or post body', async () => {
    const png = new Uint8Array(await sharp({ create: { width: 7, height: 7, channels: 3, background: '#7a3' } }).png().toBuffer());
    const rel = await saveImage(png);
    const empty = { title: '', body: '' };
    savePage('returns', { vi: { title: 'Đổi trả', body: `![ảnh](/uploads/${rel})` }, en: empty });
    await releaseImage(rel);
    expect(exists(rel)).toBe(true);

    savePage('returns', { vi: { title: 'Đổi trả', body: 'không còn ảnh' }, en: empty });
    const postId = savePost({
      coverImage: null, status: 'published',
      text: { vi: { title: 'Bài', excerpt: '', body: `x ![](/uploads/${rel})` }, en: { title: '', excerpt: '', body: '' } },
    });
    await releaseImage(rel);
    expect(exists(rel)).toBe(true);

    savePost({ id: postId, coverImage: null, status: 'published', text: { vi: { title: 'Bài', excerpt: '', body: 'hết ảnh' }, en: { title: '', excerpt: '', body: '' } } });
    await releaseImage(rel);
    expect(exists(rel)).toBe(false);
  });

  it('keeps a file used as an extra photo of a menu item', async () => {
    const png = new Uint8Array(await sharp({ create: { width: 6, height: 6, channels: 3, background: '#3a7' } }).png().toBuffer());
    const rel = await saveImage(png);
    const categoryId = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'A' }, en: { name: '' } } });
    const itemId = saveMenuItem({
      categoryId, price: 1, image: null, extraImages: [rel], isAvailable: true, isFeatured: false,
      text: { vi: { name: 'X', description: '' }, en: { name: '', description: '' } },
    });
    await releaseImage(rel);
    expect(exists(rel)).toBe(true);
    deleteMenuItem(itemId);
    await releaseImage(rel);
    expect(exists(rel)).toBe(false);
  });
});
