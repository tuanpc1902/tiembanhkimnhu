import { describe, it, expect } from 'vitest';
import { pickLocale, legacyRedirect, routeRedirect } from '@/lib/redirects';

describe('pickLocale', () => {
  it('prefers the first supported language in Accept-Language', () => {
    expect(pickLocale('en-US,en;q=0.9')).toBe('en');
    expect(pickLocale('vi-VN,vi;q=0.9,en;q=0.8')).toBe('vi');
    expect(pickLocale('fr-FR,en;q=0.5')).toBe('en');
  });
  it('defaults to Vietnamese', () => {
    expect(pickLocale('fr-FR')).toBe('vi');
    expect(pickLocale('')).toBe('vi');
    expect(pickLocale(null)).toBe('vi');
  });
});

describe('legacyRedirect', () => {
  it.each([
    ['/banh-kem', '/vi/menu#banh-kem'],
    ['/banh-kem/banh-kem-cho-nu/', '/vi/menu#banh-kem'],
    ['/banh-trung-thu', '/vi/menu#banh-trung-thu'],
    ['/banh-bao-si', '/vi/wholesale'],
    ['/gioi-thieu', '/vi/about'],
    ['/teabreak', '/vi/teabreak'],
    ['/lien-he', '/vi/contact'],
    ['/cua-hang-banh', '/vi/menu'],
    ['/product-category/tiramisu', '/vi/menu'],
    ['/san-pham/tiramisu-premium', '/vi/menu'],
    ['/blog/bai-viet', '/vi/news'],
  ])('%s -> %s', (from, to) => {
    expect(legacyRedirect(from)).toBe(to);
  });

  it('ignores new-site paths', () => {
    expect(legacyRedirect('/vi/menu')).toBeNull();
    expect(legacyRedirect('/')).toBeNull();
  });
});

describe('routeRedirect', () => {
  it('redirects the bare root to the visitor language', () => {
    expect(routeRedirect('/', '', 'en-US')).toEqual({ status: 307, location: '/en' });
    expect(routeRedirect('/', '?utm=1', 'vi')).toEqual({ status: 307, location: '/vi?utm=1' });
  });
  it('prefixes unprefixed paths and keeps the query', () => {
    expect(routeRedirect('/menu', '?a=b', 'en')).toEqual({ status: 307, location: '/en/menu?a=b' });
  });
  it('sends legacy WordPress URLs permanently', () => {
    expect(routeRedirect('/gioi-thieu', '', 'en')).toEqual({ status: 301, location: '/vi/about' });
  });
  it('leaves locale paths, admin, uploads, assets and Next internals alone', () => {
    for (const p of ['/vi', '/en/menu', '/admin/login', '/uploads/2026/09/x.webp', '/_next/static/a.js', '/favicon.ico', '/sitemap.xml', '/robots.txt']) {
      expect(routeRedirect(p, '', 'en')).toBeNull();
    }
  });
});
