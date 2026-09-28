/**
 * Content-Security-Policy for the site. Next.js bootstraps pages with inline scripts, so `script-src` keeps
 * 'unsafe-inline'; the policy still blocks plugins, foreign form targets, foreign base URLs, framing by other sites,
 * connections to other origins and embedding of anything except Google Maps.
 */
export function contentSecurityPolicy({ dev, frameAncestors }: { dev: boolean; frameAncestors: "'self'" | "'none'" }): string {
  const directives: Array<[string, string[]]> = [
    ['default-src', ["'self'"]],
    ['script-src', ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])]],
    ['style-src', ["'self'", "'unsafe-inline'"]],
    // https: because a few imported blog posts still point at photos on the old site
    ['img-src', ["'self'", 'data:', 'blob:', 'https:']],
    ['font-src', ["'self'", 'data:']],
    ['connect-src', ["'self'", ...(dev ? ['ws:', 'wss:'] : [])]],
    ['frame-src', ['https://www.google.com']],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', [frameAncestors]],
  ];
  const parts = directives.map(([name, values]) => `${name} ${values.join(' ')}`);
  if (!dev) parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}

export const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()';
