import { describe, it, expect } from 'vitest';
import { localeSwitchHref } from '@/lib/i18n/switch';

describe('localeSwitchHref', () => {
  it('swaps the language prefix and keeps the rest of the path', () => {
    expect(localeSwitchHref('/vi', '', 'en')).toBe('/en');
    expect(localeSwitchHref('/vi/menu/12', '', 'en')).toBe('/en/menu/12');
    expect(localeSwitchHref('/en/news/bai-viet', '', 'vi')).toBe('/vi/news/bai-viet');
  });

  it('keeps the query string (search words, filters, page number)', () => {
    expect(localeSwitchHref('/vi/search', 'q=b%C3%A1nh+kem', 'en')).toBe('/en/search?q=b%C3%A1nh+kem');
    expect(localeSwitchHref('/vi/menu', 'cat=3&sort=price-asc', 'en')).toBe('/en/menu?cat=3&sort=price-asc');
  });

  it('only replaces a real language prefix, never a path that merely starts with the letters', () => {
    expect(localeSwitchHref('/vietnam', '', 'en')).toBe('/en/vietnam');
    expect(localeSwitchHref('/en-gb/x', '', 'vi')).toBe('/vi/en-gb/x');
    expect(localeSwitchHref('/', '', 'vi')).toBe('/vi');
  });

  it('ignores a leading question mark on the query', () => {
    expect(localeSwitchHref('/vi/menu', '?q=a', 'en')).toBe('/en/menu?q=a');
  });
});
