import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import sharp from 'sharp';
import { resetDbForTests } from '@/db/client';
import { getConfig } from '@/lib/config';
import { listGallery } from '@/lib/content/gallery';
import { listPosts } from '@/lib/content/posts';
import { getPage } from '@/lib/content/pages';
import { getSettings } from '@/lib/content/settings';

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock('@/lib/auth/guard', () => ({ requireAdmin: async () => ({ userId: 1, email: 'a@b.c' }) }));

import { uploadGalleryAction, saveCaptionAction, deleteGalleryImageAction, reorderGalleryAction } from '@/app/admin/(panel)/gallery/actions';
import { savePostAction, deletePostAction } from '@/app/admin/(panel)/news/actions';
import { savePageAction } from '@/app/admin/(panel)/pages/[key]/actions';
import { saveSettingsAction } from '@/app/admin/(panel)/settings/actions';
import { previewMarkdownAction } from '@/app/admin/(panel)/preview/actions';

const uploadedFiles = (): string[] => {
  const dir = getConfig().uploadsDir;
  return fs.existsSync(dir) ? (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.webp')) : [];
};

function form(entries: Record<string, string | File | File[]>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) {
    if (Array.isArray(v)) v.forEach((file) => f.append(k, file));
    else f.set(k, v);
  }
  return f;
}

const pngFile = async (color: string) =>
  new File([new Uint8Array(await sharp({ create: { width: 16, height: 16, channels: 3, background: color } }).png().toBuffer())], 'x.png', { type: 'image/png' });

beforeEach(() => {
  resetDbForTests();
  fs.rmSync(getConfig().uploadsDir, { recursive: true, force: true });
});

describe('gallery actions', () => {
  it('uploads several photos at once', async () => {
    const r = await uploadGalleryAction(undefined, form({ files: [await pngFile('#f00'), await pngFile('#0f0')] }));
    expect(r).toMatchObject({ ok: true });
    expect(listGallery('vi')).toHaveLength(2);
    expect(uploadedFiles()).toHaveLength(2);
  });

  it('adds nothing when any file in the batch is not an image', async () => {
    const bad = new File(['<html>'], 'evil.jpg', { type: 'image/jpeg' });
    const r = await uploadGalleryAction(undefined, form({ files: [await pngFile('#f00'), bad] }));
    expect(r).toHaveProperty('error');
    expect(listGallery('vi')).toHaveLength(0);
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('keeps a photo that a post cover still uses when the gallery entry is deleted', async () => {
    await uploadGalleryAction(undefined, form({ files: [await pngFile('#f00')] }));
    const [g] = listGallery('vi');
    await expect(
      savePostAction(undefined, form({ title_vi: 'Bài', status: 'published', image: await pngFile('#f00') })),
    ).rejects.toThrow('NEXT_REDIRECT');
    expect(uploadedFiles()).toHaveLength(1); // same photo => one shared file
    await deleteGalleryImageAction(form({ id: String(g.id) }));
    expect(uploadedFiles()).toHaveLength(1);
    const [post] = listPosts('vi', {});
    await expect(deletePostAction(form({ id: String(post.id) }))).rejects.toThrow('NEXT_REDIRECT');
    expect(uploadedFiles()).toHaveLength(0); // last reference gone
  });

  it('adds nothing when a file has valid magic bytes but cannot be decoded', async () => {
    const corrupt = new File([new Uint8Array([0xff, 0xd8, 0xff, ...Buffer.from('<html>not a jpeg</html>')])], 'broken.jpg', { type: 'image/jpeg' });
    const r = await uploadGalleryAction(undefined, form({ files: [await pngFile('#f00'), corrupt] }));
    expect(r).toHaveProperty('error');
    expect(listGallery('vi')).toHaveLength(0);
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('asks for at least one file', async () => {
    expect(await uploadGalleryAction(undefined, form({}))).toHaveProperty('error');
  });

  it('saves captions, reorders and deletes with the file', async () => {
    await uploadGalleryAction(undefined, form({ files: [await pngFile('#f00'), await pngFile('#00f')] }));
    const [a, b] = listGallery('vi');
    expect(await saveCaptionAction(undefined, form({ id: String(a.id), caption_vi: 'Dâu', caption_en: 'Strawberry' }))).toMatchObject({ ok: true });
    expect(listGallery('en')[0].caption).toBe('Strawberry');
    await reorderGalleryAction([b.id, a.id]);
    expect(listGallery('vi').map((g) => g.id)).toEqual([b.id, a.id]);
    await deleteGalleryImageAction(form({ id: String(a.id) }));
    expect(listGallery('vi')).toHaveLength(1);
    expect(uploadedFiles()).toHaveLength(1);
    await expect(reorderGalleryAction('x' as unknown as number[])).rejects.toThrow();
  });
});

describe('news actions', () => {
  const base = { title_vi: 'Bánh Trung Thu', excerpt_vi: 'Tóm tắt', body_vi: '**Đậm**', title_en: '', excerpt_en: '', body_en: '' };

  it('publishes a post with a cover photo and redirects to the list', async () => {
    await expect(savePostAction(undefined, form({ ...base, status: 'published', image: await pngFile('#f00') }))).rejects.toThrow('NEXT_REDIRECT:/admin/news');
    const [post] = listPosts('vi', { publishedOnly: true });
    expect(post.title).toBe('Bánh Trung Thu');
    expect(post.coverImage).toMatch(/\.webp$/);
  });

  it('keeps drafts private', async () => {
    await expect(savePostAction(undefined, form({ ...base, status: 'draft' }))).rejects.toThrow('NEXT_REDIRECT');
    expect(listPosts('vi', { publishedOnly: true })).toHaveLength(0);
    expect(listPosts('vi', {})).toHaveLength(1);
  });

  it('returns an error and cleans the uploaded cover when the Vietnamese title is missing', async () => {
    const r = await savePostAction(undefined, form({ ...base, title_vi: ' ', status: 'published', image: await pngFile('#f00') }));
    expect(r).toHaveProperty('error');
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('schedules a post for a future Vietnam-time date: saved, but not public until then', async () => {
    const future = new Date(Date.now() + 3 * 86_400_000 + 3_600_000);
    const value = new Date(future.getTime() + 7 * 3_600_000).toISOString().slice(0, 16); // what the datetime-local field holds
    await expect(savePostAction(undefined, form({ ...base, status: 'published', publishedAt: value }))).rejects.toThrow('NEXT_REDIRECT');
    expect(listPosts('vi', { publishedOnly: true })).toHaveLength(0);
    const [post] = listPosts('vi', {});
    expect(post.publishedAt).toBe(Date.parse(value + ':00.000Z') - 7 * 3_600_000);
    expect(listPosts('vi', { publishedOnly: true }, post.publishedAt! + 1000)).toHaveLength(1);
  });

  it('back-dates a post and keeps the chosen date on later saves; a blank date keeps the saved one', async () => {
    await expect(savePostAction(undefined, form({ ...base, status: 'published', publishedAt: '2024-05-06T08:00' }))).rejects.toThrow('NEXT_REDIRECT');
    const [post] = listPosts('vi', { publishedOnly: true });
    expect(post.publishedAt).toBe(Date.UTC(2024, 4, 6, 1, 0));
    await expect(savePostAction(undefined, form({ ...base, id: String(post.id), status: 'published', publishedAt: '' }))).rejects.toThrow('NEXT_REDIRECT');
    expect(listPosts('vi', { publishedOnly: true })[0].publishedAt).toBe(post.publishedAt);
  });

  it('rejects a malformed date without saving or leaving the cover behind', async () => {
    const r = await savePostAction(undefined, form({ ...base, status: 'published', publishedAt: 'ngày mai', image: await pngFile('#f00') }));
    expect(r).toHaveProperty('error');
    expect(listPosts('vi', {})).toHaveLength(0);
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('deletes a post and its cover', async () => {
    await expect(savePostAction(undefined, form({ ...base, status: 'published', image: await pngFile('#f00') }))).rejects.toThrow('NEXT_REDIRECT');
    const [post] = listPosts('vi', {});
    await expect(deletePostAction(form({ id: String(post.id) }))).rejects.toThrow('NEXT_REDIRECT:/admin/news');
    expect(listPosts('vi', {})).toHaveLength(0);
    expect(uploadedFiles()).toHaveLength(0);
  });
});

describe('page and settings actions', () => {
  it('saves a content page and rejects unknown keys', async () => {
    const ok = await savePageAction(undefined, form({ key: 'about', title_vi: 'Giới thiệu', body_vi: 'Nội dung', title_en: 'About', body_en: 'Text' }));
    expect(ok).toMatchObject({ ok: true });
    expect(getPage('en', 'about')?.title).toBe('About');
    expect(await savePageAction(undefined, form({ key: 'secret', title_vi: 'x', body_vi: '' }))).toHaveProperty('error');
  });

  it('saves settings, mapping the banner checkbox and translated text', async () => {
    const r = await saveSettingsAction(undefined, form({
      phone: '0344 777 818', facebook: 'https://facebook.com/x', seasonalBannerEnabled: 'on',
      tagline_vi: 'Bánh tươi', tagline_en: 'Fresh cakes', certifications_vi: 'ISO 22000:2018\nVSATTP',
    }));
    expect(r).toMatchObject({ ok: true });
    const en = getSettings('en');
    expect(en).toMatchObject({ phone: '0344 777 818', seasonalBannerEnabled: '1', tagline: 'Fresh cakes' });
    expect(en.certifications).toBe('ISO 22000:2018\nVSATTP');
  });

  it('uploads, replaces and removes the hero image, deleting files nobody uses', async () => {
    await saveSettingsAction(undefined, form({ heroFile: await pngFile('#f00') }));
    const first = getSettings('vi').heroImage;
    expect(first).toMatch(/\.webp$/);
    expect(uploadedFiles()).toHaveLength(1);

    await saveSettingsAction(undefined, form({ phone: '0344777818' })); // saving without touching the photo keeps it
    expect(getSettings('vi').heroImage).toBe(first);

    await saveSettingsAction(undefined, form({ heroFile: await pngFile('#00f') }));
    expect(getSettings('vi').heroImage).not.toBe(first);
    expect(uploadedFiles()).toHaveLength(1);

    await saveSettingsAction(undefined, form({ removeHero: 'on' }));
    expect(getSettings('vi').heroImage).toBe('');
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('uploads and removes the logo and the favicon independently of each other and of the hero image', async () => {
    await saveSettingsAction(undefined, form({ logoFile: await pngFile('#f00'), faviconFile: await pngFile('#0f0') }));
    const s = getSettings('vi');
    expect(s.logo).toMatch(/[.]webp$/);
    expect(s.favicon).toMatch(/[.]webp$/);
    expect(s.heroImage).toBe('');
    expect(uploadedFiles()).toHaveLength(2);

    await saveSettingsAction(undefined, form({ removeLogo: 'on' }));
    expect(getSettings('vi')).toMatchObject({ logo: '', favicon: s.favicon });
    expect(uploadedFiles()).toHaveLength(1);

    await saveSettingsAction(undefined, form({ removeFavicon: 'on' }));
    expect(getSettings('vi').favicon).toBe('');
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('saves nothing and leaves no stray file when one of several pictures is not an image', async () => {
    const r = await saveSettingsAction(undefined, form({ logoFile: await pngFile('#f00'), faviconFile: new File(['<svg/>'], 'a.png', { type: 'image/png' }) }));
    expect(r).toHaveProperty('error');
    expect(getSettings('vi')).toMatchObject({ logo: '', favicon: '' });
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('lets an explicit removal win when a file is still selected in the form', async () => {
    await saveSettingsAction(undefined, form({ heroFile: await pngFile('#f00') }));
    expect(uploadedFiles()).toHaveLength(1);
    await saveSettingsAction(undefined, form({ removeHero: 'on', heroFile: await pngFile('#f00') }));
    expect(getSettings('vi').heroImage).toBe('');
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('rejects a non-image hero upload and saves nothing', async () => {
    const r = await saveSettingsAction(undefined, form({ phone: '0344777818', heroFile: new File(['<svg/>'], 'a.jpg', { type: 'image/jpeg' }) }));
    expect(r).toHaveProperty('error');
    expect(getSettings('vi').phone).toBe('');
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('rejects javascript: URLs and saves nothing', async () => {
    const r = await saveSettingsAction(undefined, form({ facebook: 'javascript:alert(1)', phone: '0344777818' }));
    expect(r).toHaveProperty('error');
    expect(getSettings('vi').phone).toBe('');
  });

  it('preview renders sanitized markdown', async () => {
    const html = await previewMarkdownAction('**đậm** <script>alert(1)</script>');
    expect(html).toContain('<strong>đậm</strong>');
    expect(html).not.toContain('<script');
  });
});
