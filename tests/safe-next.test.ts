import { describe, it, expect } from 'vitest';
import { safeNext } from '@/lib/auth/redirect';
import { clientIp } from '@/lib/client-ip';

describe('safeNext', () => {
  it('keeps paths on this site, including their query string', () => {
    expect(safeNext('/vi/basket', '/vi')).toBe('/vi/basket');
    expect(safeNext('/vi/menu?q=a&cat=2', '/vi')).toBe('/vi/menu?q=a&cat=2');
  });

  it('falls back for anything that could leave the site or is not a path', () => {
    for (const bad of ['//evil.example', 'https://evil.example', 'javascript:alert(1)', '/\\evil.example', 'vi/menu', '', '/a\nb', undefined, null]) {
      expect(safeNext(bad as string | undefined, '/vi/account'), String(bad)).toBe('/vi/account');
    }
  });
});

describe('clientIp', () => {
  it('uses the first forwarded address, then X-Real-IP, then one shared bucket', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' }))).toBe('203.0.113.5');
    expect(clientIp(new Headers({ 'x-real-ip': '198.51.100.2' }))).toBe('198.51.100.2');
    expect(clientIp(new Headers())).toBe('unknown');
  });
});
