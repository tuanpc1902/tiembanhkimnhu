/**
 * The visitor's address for rate limiting: the first `X-Forwarded-For` value, which the shipped Caddy sets itself
 * (see DEPLOY.md before putting another proxy in front). Falls back to `X-Real-IP`, then to one shared bucket.
 */
export function clientIp(h: Headers): string {
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
}
