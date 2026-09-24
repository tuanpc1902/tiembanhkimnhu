import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { getPage, getPageForEdit, savePage, pageExists, isPageKey, listPages, PAGE_KEYS } from '@/lib/content/pages';

const text = (vi: string, en = '') => ({ vi: { title: vi, body: `${vi} body` }, en: { title: en, body: en ? `${en} body` : '' } });

beforeEach(() => resetDbForTests());

describe('pages', () => {
  it('validates keys', () => {
    expect(isPageKey('teabreak')).toBe(true);
    expect(isPageKey('secret')).toBe(false);
  });

  it('is empty until saved, then localized with fallback', () => {
    expect(pageExists('about')).toBe(false);
    expect(getPage('vi', 'about')).toBeUndefined();
    savePage('about', text('Giới thiệu'));
    expect(pageExists('about')).toBe(true);
    expect(getPage('en', 'about')).toEqual({ title: 'Giới thiệu', body: 'Giới thiệu body' });
    savePage('about', text('Giới thiệu', 'About'));
    expect(getPage('en', 'about')).toEqual({ title: 'About', body: 'About body' });
    expect(getPageForEdit('about').text.en.title).toBe('About');
  });

  it('supports the policy and information pages carried over from the old site', () => {
    for (const key of ['returns', 'privacy', 'inspection', 'terms', 'shipping', 'payment', 'paymentsecurity', 'careers', 'classes', 'announcements', 'cafesupply']) {
      expect(isPageKey(key), key).toBe(true);
    }
    expect(new Set(PAGE_KEYS).size).toBe(PAGE_KEYS.length);
  });

  it('lists only pages that have content, in menu order, with localized titles and their group', () => {
    expect(listPages('vi')).toEqual([]);
    savePage('terms', text('Điều khoản', 'Terms'));
    savePage('careers', text('Tuyển dụng'));
    savePage('returns', text('Đổi trả', 'Returns'));
    const vi = listPages('vi');
    expect(vi.map((p) => p.key)).toEqual(['careers', 'returns', 'terms']);
    expect(vi.find((p) => p.key === 'careers')).toMatchObject({ title: 'Tuyển dụng', group: 'info' });
    expect(vi.find((p) => p.key === 'returns')).toMatchObject({ group: 'policy' });
    expect(listPages('en').find((p) => p.key === 'careers')!.title).toBe('Tuyển dụng'); // falls back to Vietnamese
    expect(listPages('en').find((p) => p.key === 'terms')!.title).toBe('Terms');
  });

  it('requires a Vietnamese title', () => {
    expect(() => savePage('about', text(' '))).toThrow(ValidationError);
  });
});
