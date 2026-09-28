import os from 'node:os';
import type { NextConfig } from 'next';
import { contentSecurityPolicy, PERMISSIONS_POLICY } from './src/lib/security-headers';

const dev = process.env.NODE_ENV !== 'production';

const nextConfig: NextConfig = {
  output: 'standalone',
  // Lets the end-to-end server build into its own folder so it can run next to a preview `next dev`.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  poweredByHeader: false,
  // Dev server only (ignored in production): by default `next dev` answers 403 to its CSS/JS when the page is opened
  // from any host other than localhost, e.g. through a tunnel or by computer name, which shows up as an unstyled page.
  allowedDevOrigins: [
    os.hostname().toLowerCase(),
    '*.local',
    '192.168.*.*',
    '10.*.*.*',
    '172.*.*.*',
    '**.devtunnels.ms',
    '**.app.github.dev',
    '**.ngrok-free.app',
    '**.ngrok.app',
    '**.trycloudflare.com',
    '**.loca.lt',
  ],
  serverExternalPackages: ['better-sqlite3', 'sharp'],
  experimental: { serverActions: { bodySizeLimit: '40mb' } },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: PERMISSIONS_POLICY },
          { key: 'Content-Security-Policy', value: contentSecurityPolicy({ dev, frameAncestors: "'self'" }) },
        ],
      },
      {
        // The admin area must never be framed by another site, and must not be cached by shared caches.
        source: '/admin/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: contentSecurityPolicy({ dev, frameAncestors: "'none'" }) },
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
    ];
  },
};

export default nextConfig;
