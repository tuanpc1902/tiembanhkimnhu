import { describe, it, expect } from 'vitest';
import { foldText, slugify, uniqueSlug } from '@/lib/slug';

describe('slugify', () => {
  it('removes Vietnamese diacritics and maps Đ/đ', () => {
    expect(slugify('Bánh Mì Cốm Dừa')).toBe('banh-mi-com-dua');
    expect(slugify('Đường Đen & Sữa Đặc')).toBe('duong-den-sua-dac');
    expect(slugify('Tiramisu Premium!')).toBe('tiramisu-premium');
  });

  it('never returns an empty slug', () => {
    expect(slugify('***')).toBe('muc');
    expect(slugify('')).toBe('muc');
  });

  it('caps the length without leaving a trailing dash', () => {
    const s = slugify('a'.repeat(79) + ' b' + 'c'.repeat(50));
    expect(s.length).toBeLessThanOrEqual(80);
    expect(s.endsWith('-')).toBe(false);
  });

  it('a longer cap can be requested (old blog addresses run past 80 characters)', () => {
    const long = 'mot-'.repeat(25) + 'het'; // 103 characters
    expect(slugify(long, 200)).toBe(long);
    expect(uniqueSlug(long, () => false, 200)).toBe(long);
    expect(slugify(long).length).toBeLessThanOrEqual(80);
  });

  it('uniqueSlug appends a counter until free', () => {
    const taken = new Set(['banh-kem', 'banh-kem-2']);
    expect(uniqueSlug('Bánh Kem', (s) => taken.has(s))).toBe('banh-kem-3');
    expect(uniqueSlug('Tart', (s) => taken.has(s))).toBe('tart');
  });

  it('foldText keeps spaces but drops accents and case', () => {
    expect(foldText('  Bánh Ngọt ')).toBe('banh ngot');
  });
});
