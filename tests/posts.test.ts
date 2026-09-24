import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { savePost, listPosts, countPosts, searchPosts, getPostBySlug, getPostForEdit, deletePost, type PostInput } from '@/lib/content/posts';

const NOW = Date.UTC(2026, 8, 24, 12);
const DAY = 86_400_000;

const post = (over: Partial<PostInput> & { title: string }): PostInput => ({
  coverImage: null,
  status: 'published',
  text: { vi: { title: over.title, excerpt: 'Tóm tắt', body: 'Nội dung' }, en: { title: '', excerpt: '', body: '' } },
  ...over,
});

beforeEach(() => resetDbForTests());

describe('posts', () => {
  it('creates unique slugs from Vietnamese titles', () => {
    const a = savePost(post({ title: 'Bánh Trung Thu 2026' }), NOW);
    const b = savePost(post({ title: 'Bánh Trung Thu 2026' }), NOW);
    expect(getPostForEdit(a)!.slug).toBe('banh-trung-thu-2026');
    expect(getPostForEdit(b)!.slug).toBe('banh-trung-thu-2026-2');
  });

  it('stamps publishedAt when first published and keeps it on later edits', () => {
    const id = savePost(post({ title: 'A' }), NOW);
    expect(getPostForEdit(id)!.publishedAt).toBe(NOW);
    savePost({ ...post({ title: 'A2' }), id }, NOW + DAY);
    expect(getPostForEdit(id)!.publishedAt).toBe(NOW);
  });

  it('never exposes drafts or future-dated posts publicly', () => {
    savePost(post({ title: 'Nháp', status: 'draft' }), NOW);
    savePost(post({ title: 'Tương lai', publishedAt: NOW + DAY }), NOW);
    const ok = savePost(post({ title: 'Đã đăng' }), NOW);
    expect(listPosts('vi', { publishedOnly: true }, NOW).map((p) => p.title)).toEqual(['Đã đăng']);
    expect(getPostBySlug('vi', 'nhap', NOW)).toBeUndefined();
    expect(getPostBySlug('vi', 'tuong-lai', NOW)).toBeUndefined();
    expect(getPostBySlug('vi', 'da-dang', NOW)?.id).toBe(ok);
    expect(getPostBySlug('vi', 'tuong-lai', NOW + 2 * DAY)?.title).toBe('Tương lai');
    expect(listPosts('vi', {}, NOW)).toHaveLength(3);
  });

  it('orders newest first and honours limit; localizes with fallback', () => {
    savePost(post({ title: 'Cũ', publishedAt: NOW - 2 * DAY }), NOW);
    savePost(post({ title: 'Mới', publishedAt: NOW - DAY }), NOW);
    expect(listPosts('en', { publishedOnly: true, limit: 1 }, NOW)[0]).toMatchObject({ title: 'Mới', excerpt: 'Tóm tắt' });
  });

  it('lists summaries without loading the (possibly huge) body', () => {
    savePost(post({ title: 'A' }), NOW);
    const [summary] = listPosts('vi', {}, NOW);
    expect(summary).toMatchObject({ title: 'A', excerpt: 'Tóm tắt' });
    expect('body' in summary).toBe(false);
  });

  it('pages through published posts with offset and counts them', () => {
    for (let i = 1; i <= 5; i++) savePost(post({ title: 'Bài ' + i, publishedAt: NOW - i * DAY }), NOW);
    savePost(post({ title: 'Nháp', status: 'draft' }), NOW);
    savePost(post({ title: 'Tương lai', publishedAt: NOW + DAY }), NOW);
    const titles = (offset: number) => listPosts('vi', { publishedOnly: true, limit: 2, offset }, NOW).map((x) => x.title);
    expect(titles(0)).toEqual(['Bài 1', 'Bài 2']);
    expect(titles(2)).toEqual(['Bài 3', 'Bài 4']);
    expect(titles(4)).toEqual(['Bài 5']);
    expect(titles(6)).toEqual([]);
    expect(countPosts({ publishedOnly: true }, NOW)).toBe(5);
    expect(countPosts({}, NOW)).toBe(7);
  });

  it('searches published posts by title or excerpt, ignoring accents, case and word order', () => {
    savePost(post({ title: 'Bánh Trung Thu 2026', publishedAt: NOW - DAY }), NOW);
    savePost({ ...post({ title: 'Tin khác', publishedAt: NOW - 2 * DAY }), text: { vi: { title: 'Tin khác', excerpt: 'Mẹo giữ bánh kem tươi', body: 'x' }, en: { title: '', excerpt: '', body: '' } } }, NOW);
    savePost(post({ title: 'Bánh nháp', status: 'draft' }), NOW);
    const titles = (q: string, limit?: number) => searchPosts('vi', q, limit, NOW).map((p) => p.title);
    expect(titles('TRUNG thu')).toEqual(['Bánh Trung Thu 2026']);
    expect(titles('kem banh')).toEqual(['Tin khác']);
    expect(titles('bánh')).toEqual(['Bánh Trung Thu 2026', 'Tin khác']);
    expect(titles('bánh', 1)).toEqual(['Bánh Trung Thu 2026']);
    expect(titles('nháp')).toEqual([]);
    expect(titles('   ')).toEqual([]);
  });

  it('refuses to update a post that was deleted in another tab instead of silently recreating it', () => {
    const id = savePost(post({ title: 'A' }), NOW);
    deletePost(id);
    expect(() => savePost({ ...post({ title: 'A2' }), id }, NOW)).toThrow(ValidationError);
    expect(listPosts('vi', {}, NOW)).toHaveLength(0);
  });

  it('validates title and cover image; deletes returning the cover path', () => {
    expect(() => savePost(post({ title: ' ' }), NOW)).toThrow(ValidationError);
    expect(() => savePost(post({ title: 'X', coverImage: 'http://evil/x.png' }), NOW)).toThrow(ValidationError);
    const id = savePost(post({ title: 'Y', coverImage: '2026/09/0000000000000009.webp' }), NOW);
    expect(deletePost(id)).toBe('2026/09/0000000000000009.webp');
    expect(getPostForEdit(id)).toBeUndefined();
  });
});
