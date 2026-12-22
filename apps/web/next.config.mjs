import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

process.env.NEXT_DISABLE_TRACING = '1';

/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => ({
  reactStrictMode: true,
  optimizeFonts: false,
  distDir: phase === PHASE_DEVELOPMENT_SERVER ? '.next_dev' : '.next_build',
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
});

export default nextConfig;
