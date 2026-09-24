import { describe, it, expect } from 'vitest';
import { localize } from '@/lib/i18n/localize';
import { isLocale } from '@/lib/i18n/locales';

const rows = [
  { locale: 'vi', name: 'Bánh kem', description: 'Mô tả' },
  { locale: 'en', name: 'Cake', description: '' },
];

describe('localize', () => {
  it('returns the requested locale when present', () => {
    expect(localize(rows, 'en', ['name'])).toEqual({ name: 'Cake' });
  });

  it('falls back to Vietnamese per field when English is empty', () => {
    expect(localize(rows, 'en', ['name', 'description'])).toEqual({ name: 'Cake', description: 'Mô tả' });
  });

  it('treats whitespace-only English as missing', () => {
    const r = [{ locale: 'vi', name: 'Bánh' }, { locale: 'en', name: '   ' }];
    expect(localize(r, 'en', ['name'])).toEqual({ name: 'Bánh' });
  });

  it('falls back when there is no English row at all', () => {
    expect(localize([rows[0]], 'en', ['name'])).toEqual({ name: 'Bánh kem' });
  });

  it('returns empty strings when nothing exists', () => {
    expect(localize([], 'vi', ['name'])).toEqual({ name: '' });
  });

  it('validates locales', () => {
    expect(isLocale('vi')).toBe(true);
    expect(isLocale('fr')).toBe(false);
  });
});
