import type { Metadata, Viewport } from 'next';
import './globals.css';
import 'leaflet/dist/leaflet.css';
import { ThemeProvider } from '@/components/theme-provider';
import { ToastProvider } from '@/components/ui/toast';
import { MobileBottomBar } from '@/components/layout/mobile-bottom-bar';
import { ScrollProgress } from '@/components/animation/scroll-progress';
import { CursorSpotlight } from '@/components/animation/cursor-spotlight';

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#4F46E5' },
    { media: '(prefers-color-scheme: dark)', color: '#0B0F17' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://bookwise.in'),
  title: {
    default: 'Bookwise | Trusted Help, Right in Your Neighbourhood',
    template: '%s | Bookwise Mumbai',
  },
  description:
    'Mumbai’s verified local services platform. Book electricians, plumbers, tutors, tiffin, tailors, and repair specialists with upfront prices and guaranteed time slots.',
  keywords: [
    'local services Mumbai',
    'electrician Andheri',
    'plumber Bandra',
    'home tutor Powai',
    'tiffin service Mumbai',
    'tailor Dadar',
    'AC repair Juhu',
    'bookwise Mumbai',
    'Mumbai home repair',
  ],
  authors: [{ name: 'Bookwise Technologies India' }],
  creator: 'Bookwise Technologies India Pvt Ltd',
  publisher: 'Bookwise Technologies India Pvt Ltd',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [{ url: '/icon.png', type: 'image/png', sizes: '512x512' }],
    shortcut: [{ url: '/icon.png', type: 'image/png' }],
    apple: [{ url: '/apple-icon.png', type: 'image/png', sizes: '512x512' }],
  },
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'Bookwise | Trusted Help, Right in Your Neighbourhood (Mumbai)',
    description:
      'Book verified electricians, plumbers, tutors, tiffin, and home repair experts in Mumbai with guaranteed slots and upfront transparent pricing.',
    url: 'https://bookwise.in',
    siteName: 'Bookwise',
    locale: 'en_IN',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Bookwise | Trusted Help, Right in Your Neighbourhood',
    description:
      'Verified local service professionals across Mumbai. Upfront pricing, guaranteed time slots, and trusted doorstep service.',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Bookwise',
  },
};

// JSON-LD Structured Data Schema for Local Services in Mumbai
const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'LocalBusiness',
  name: 'Bookwise Technologies India',
  image: 'https://bookwise.in/icon-512.png',
  '@id': 'https://bookwise.in',
  url: 'https://bookwise.in',
  telephone: '+912240001234',
  priceRange: '₹₹',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'G Block, Bandra Kurla Complex, Bandra East',
    addressLocality: 'Mumbai',
    addressRegion: 'Maharashtra',
    postalCode: '400051',
    addressCountry: 'IN',
  },
  geo: {
    '@type': 'GeoCoordinates',
    latitude: 19.0760,
    longitude: 72.8777,
  },
  areaServed: [
    { '@type': 'AdministrativeArea', name: 'Andheri' },
    { '@type': 'AdministrativeArea', name: 'Bandra' },
    { '@type': 'AdministrativeArea', name: 'Juhu' },
    { '@type': 'AdministrativeArea', name: 'Powai' },
    { '@type': 'AdministrativeArea', name: 'Dadar' },
    { '@type': 'AdministrativeArea', name: 'Worli' },
    { '@type': 'AdministrativeArea', name: 'Lower Parel' },
    { '@type': 'AdministrativeArea', name: 'Colaba' },
    { '@type': 'AdministrativeArea', name: 'Chembur' },
    { '@type': 'AdministrativeArea', name: 'Thane' },
    { '@type': 'AdministrativeArea', name: 'Navi Mumbai' },
  ],
  openingHoursSpecification: {
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ],
    opens: '07:00',
    closes: '22:00',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Sora:wght@400;500;600;700;800&display=swap"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-screen antialiased bg-slate-50 dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100 selection:bg-brand-500 selection:text-white">
        {/* Skip to Content for Screen Readers & Keyboard Users (a11y) */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-brand-600 focus:text-white focus:rounded-xl focus:shadow-xl focus:font-bold focus:outline-none focus:ring-2 focus:ring-white"
        >
          Skip to main content
        </a>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <ToastProvider>
            <ScrollProgress />
            <CursorSpotlight />
            <div id="main-content" className="w-full max-w-full overflow-x-clip pb-20 lg:pb-0">{children}</div>
            <MobileBottomBar />
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
