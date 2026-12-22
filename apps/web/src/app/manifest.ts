import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Bookwise | Local Services Booking Platform',
    short_name: 'Bookwise',
    description:
      'Book verified local service professionals in Mumbai with upfront transparent pricing and guaranteed time slots.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0B0F17',
    theme_color: '#4F46E5',
    orientation: 'portrait-primary',
    categories: ['lifestyle', 'utilities', 'productivity', 'business'],
    lang: 'en-IN',
    icons: [
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-192.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}

