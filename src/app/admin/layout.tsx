import type { Metadata } from 'next';
import { THEME_INIT_SCRIPT } from '@/lib/theme-script';
import '../globals.css';

export const metadata: Metadata = { title: 'Quản trị', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the inline script below sets data-theme on this element before hydration, on purpose.
    <html lang="vi" suppressHydrationWarning>
      <head>
        {/* Resolves light/dark before the first paint, so there is no flash of the wrong theme. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
