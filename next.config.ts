import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  // Lets the end-to-end server build into its own folder so it can run next to a preview `next dev`.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  poweredByHeader: false,
  serverExternalPackages: ['better-sqlite3', 'sharp'],
  experimental: { serverActions: { bodySizeLimit: '40mb' } },
};

export default nextConfig;
