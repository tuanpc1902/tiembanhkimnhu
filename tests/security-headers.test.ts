import { describe, it, expect } from 'vitest';
import { contentSecurityPolicy, PERMISSIONS_POLICY } from '@/lib/security-headers';

const directives = (csp: string) => Object.fromEntries(csp.split(';').map((d) => d.trim()).filter(Boolean).map((d) => [d.split(' ')[0], d.split(' ').slice(1)]));

describe('contentSecurityPolicy', () => {
  const prod = directives(contentSecurityPolicy({ dev: false, frameAncestors: "'self'" }));

  it('locks down plugins, base URL, form targets and framing', () => {
    expect(prod['object-src']).toEqual(["'none'"]);
    expect(prod['base-uri']).toEqual(["'self'"]);
    expect(prod['form-action']).toEqual(["'self'"]);
    expect(prod['frame-ancestors']).toEqual(["'self'"]);
    expect(directives(contentSecurityPolicy({ dev: false, frameAncestors: "'none'" }))['frame-ancestors']).toEqual(["'none'"]);
  });

  it('allows only what the site uses: own scripts/styles/fonts, images from anywhere over https, Google Maps frames', () => {
    expect(prod['default-src']).toEqual(["'self'"]);
    expect(prod['script-src']).toContain("'self'");
    expect(prod['script-src']).not.toContain("'unsafe-eval'");
    expect(prod['img-src']).toEqual(expect.arrayContaining(["'self'", 'data:', 'blob:', 'https:']));
    expect(prod['frame-src']).toEqual(expect.arrayContaining(['https://www.google.com']));
    expect(prod['connect-src']).toEqual(["'self'"]);
    expect(prod).toHaveProperty('upgrade-insecure-requests');
  });

  it('only the dev server may use eval and websockets (React refresh)', () => {
    const dev = directives(contentSecurityPolicy({ dev: true, frameAncestors: "'self'" }));
    expect(dev['script-src']).toContain("'unsafe-eval'");
    expect(dev['connect-src']).toEqual(expect.arrayContaining(["'self'", 'ws:', 'wss:']));
    expect(dev).not.toHaveProperty('upgrade-insecure-requests');
  });
});

describe('PERMISSIONS_POLICY', () => {
  it('switches off device features the site never uses', () => {
    for (const f of ['camera=()', 'microphone=()', 'geolocation=()', 'payment=()']) expect(PERMISSIONS_POLICY).toContain(f);
  });
});
