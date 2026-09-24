import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { addGalleryImage, listGallery, listGalleryAdmin, saveGalleryCaption, deleteGalleryImage, reorderGallery } from '@/lib/content/gallery';
import { ValidationError } from '@/lib/content/translations';

const P1 = '2026/09/0000000000000001.webp';
const P2 = '2026/09/0000000000000002.webp';
const cap = (vi: string, en = '') => ({ vi: { caption: vi }, en: { caption: en } });

beforeEach(() => resetDbForTests());

describe('gallery', () => {
  it('adds images in order and rejects invalid paths', () => {
    addGalleryImage(P1);
    addGalleryImage(P2);
    expect(listGallery('vi').map((g) => g.image)).toEqual([P1, P2]);
    expect(() => addGalleryImage('../evil.png')).toThrow(ValidationError);
  });

  it('captions are optional and fall back to Vietnamese', () => {
    const id = addGalleryImage(P1);
    expect(listGallery('en')[0].caption).toBe('');
    saveGalleryCaption(id, cap('Bánh kem dâu'));
    expect(listGallery('en')[0].caption).toBe('Bánh kem dâu');
    saveGalleryCaption(id, cap('Bánh kem dâu', 'Strawberry cake'));
    expect(listGallery('en')[0].caption).toBe('Strawberry cake');
    expect(listGalleryAdmin()[0].caption.en.caption).toBe('Strawberry cake');
    saveGalleryCaption(id, cap('', ''));
    expect(listGallery('vi')[0].caption).toBe('');
  });

  it('refuses a caption for an image deleted in another tab', () => {
    const id = addGalleryImage(P1);
    deleteGalleryImage(id);
    expect(() => saveGalleryCaption(id, cap('x'))).toThrow(ValidationError);
  });

  it('reorders and deletes, returning the file path for cleanup', () => {
    const a = addGalleryImage(P1);
    const b = addGalleryImage(P2);
    reorderGallery([b, a]);
    expect(listGallery('vi').map((g) => g.id)).toEqual([b, a]);
    expect(deleteGalleryImage(a)).toBe(P1);
    expect(listGallery('vi')).toHaveLength(1);
    expect(deleteGalleryImage(9999)).toBeNull();
  });
});
