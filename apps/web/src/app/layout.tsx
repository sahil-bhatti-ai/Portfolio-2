import type { Metadata, Viewport } from 'next';
import { JetBrains_Mono, Source_Serif_4 } from 'next/font/google';
import localFont from 'next/font/local';

import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from '@/lib/site';

import './globals.css';

const serif = Source_Serif_4({
  subsets: ['latin'],
  variable: '--font-source-serif',
  // 'optional': no late re-paint when the font arrives (keeps LCP low); falls back to
  // a metric-matched local serif on very slow first loads.
  display: 'optional',
  // Only the admin uses this face now; the public site is set in sans + IBM Plex Mono.
  preload: false,
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'optional',
  // Only the admin uses this face now (see plexMono for the public site).
  preload: false,
});

// IBM Plex Mono (SIL OFL, src/fonts/IBM-Plex-Mono-OFL.txt), self-hosted: the public site's
// technical labels. 'swap' so it always arrives; mono-to-mono fallback keeps the shift tiny.
const plexMono = localFont({
  src: [
    { path: '../fonts/ibm-plex-mono-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: '../fonts/ibm-plex-mono-latin-600-normal.woff2', weight: '600', style: 'normal' },
  ],
  variable: '--font-plex-mono',
  display: 'swap',
  fallback: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Courier New', 'monospace'],
  adjustFontFallback: false,
});

const THEME_SCRIPT = `try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s — ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  openGraph: { type: 'website', siteName: SITE_NAME, locale: 'en_GB' },
  twitter: { card: 'summary_large_image' },
  alternates: { types: { 'application/rss+xml': '/feed.xml' } },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f6f3e9' },
    { media: '(prefers-color-scheme: dark)', color: '#171612' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${serif.variable} ${mono.variable} ${plexMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Applies the saved theme before first paint (inline: no extra request). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        {children}
        {/* Cookieless Vercel Web Analytics, same-origin; off unless explicitly enabled. */}
        {process.env.NEXT_PUBLIC_ANALYTICS === 'true' && (
          <script defer src="/_vercel/insights/script.js" />
        )}
      </body>
    </html>
  );
}
