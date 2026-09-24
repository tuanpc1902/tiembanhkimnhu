import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { getPage, getPageForEdit, savePage, pageExists, isPageKey } from '@/lib/content/pages';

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

  it('requires a Vietnamese title', () => {
    expect(() => savePage('about', text(' '))).toThrow(ValidationError);
  });
});
