import { describe, it, expect } from 'vitest';
import { localePath, formatPrice, formatDate } from '@/lib/site';

describe('site helpers', () => {
  it('builds locale paths', () => {
    expect(localePath('vi')).toBe('/vi');
    expect(localePath('vi', '/')).toBe('/vi');
    expect(localePath('en', '/menu')).toBe('/en/menu');
    expect(localePath('en', 'menu')).toBe('/en/menu');
  });

  it('formats prices and hides zero prices', () => {
    expect(formatPrice(28000, 'vi')).toMatch(/^28[.,  ]?000₫$/);
    expect(formatPrice(28000, 'en')).toBe('28,000 VND');
    expect(formatPrice(0, 'vi')).toBeNull();
  });

  it('formats dates in the shop time zone', () => {
    expect(formatDate(Date.UTC(2026, 8, 24, 12), 'en')).toContain('2026');
  });
});
