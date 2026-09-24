import { describe, it, expect } from 'vitest';
import nextConfig from '../next.config';

describe('security headers', () => {
  it('sets nosniff and a referrer policy everywhere', async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === '/(.*)')!;
    const map = Object.fromEntries(all.headers.map((h) => [h.key, h.value]));
    expect(map['X-Content-Type-Options']).toBe('nosniff');
    expect(map['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
  });

  it('forbids framing and caching of the admin area', async () => {
    const rules = await nextConfig.headers!();
    const admin = rules.find((r) => r.source === '/admin/:path*')!;
    const map = Object.fromEntries(admin.headers.map((h) => [h.key, h.value]));
    expect(map['X-Frame-Options']).toBe('DENY');
    expect(map['Content-Security-Policy']).toBe("frame-ancestors 'none'");
    expect(map['Cache-Control']).toBe('no-store');
  });
});
