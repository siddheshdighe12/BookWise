
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

process.env.NEXT_DISABLE_TRACING = '1';

/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => ({
  reactStrictMode: true,
  optimizeFonts: false,
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next_dev' : '.next',
  transpilePackages: ['@bookwise/shared'],
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
    ],
  },
  async rewrites() {
    const proxyOriginRaw =
      process.env.API_PROXY_TARGET ||
      (process.env.NEXT_PUBLIC_API_URL?.startsWith('http')
        ? process.env.NEXT_PUBLIC_API_URL.replace(/\/api\/v1\/?$/, '')
        : '');
    const proxyOrigin = proxyOriginRaw.trim().replace(/\/+$/, '');
    if (!proxyOrigin) {
      return [];
    }
    return [
      {
        source: '/api/v1/:path*',
        destination: `${proxyOrigin}/api/v1/:path*`,
      },
    ];
  },
});

export default nextConfig;
