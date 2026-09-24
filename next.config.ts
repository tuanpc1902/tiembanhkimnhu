import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  serverExternalPackages: ['better-sqlite3', 'sharp'],
  experimental: { serverActions: { bodySizeLimit: '40mb' } },
};

export default nextConfig;
